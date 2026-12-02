//! Give each TUIC node one address for the lifetime of a generated profile.
//! Its server name (including TLS identity) and the downloaded subscription stay intact.
use clash_verge_logging::{Type, logging};
use futures::{StreamExt as _, stream};
use reqwest::{Client, Url};
use serde::Deserialize;
use serde_yaml_ng::{Mapping, Value};
use std::{
    collections::{BTreeSet, HashMap},
    net::{IpAddr, Ipv4Addr},
    time::Duration,
};

#[derive(Deserialize)]
struct Reply {
    #[serde(rename = "Status")]
    status: u16,
    #[serde(rename = "Answer", default)]
    answers: Vec<Record>,
}

#[derive(Deserialize)]
struct Record {
    name: String,
    #[serde(rename = "type")]
    kind: u16,
    data: String,
}

fn public_v4(ip: Ipv4Addr) -> bool {
    let [a, b, ..] = ip.octets();
    a != 0
        && a < 224
        && !ip.is_private()
        && !ip.is_loopback()
        && !ip.is_link_local()
        && !ip.is_documentation()
        && !(a == 100 && (64..128).contains(&b))
        && !(a == 198 && (b == 18 || b == 19))
        && !(a == 192 && b == 0)
}

fn address(reply: Reply, server: &str) -> Option<Ipv4Addr> {
    if reply.status != 0 {
        return None;
    }
    let mut name = server.trim_end_matches('.');
    for _ in 0..16 {
        let mut records = reply
            .answers
            .iter()
            .filter(|r| r.name.trim_end_matches('.').eq_ignore_ascii_case(name));
        if let Some(ip) = records
            .clone()
            .filter(|r| r.kind == 1)
            .filter_map(|r| r.data.parse().ok())
            .filter(|ip| public_v4(*ip))
            .min()
        {
            return Some(ip);
        }
        name = records.find(|r| r.kind == 5)?.data.trim_end_matches('.');
    }
    None
}

async fn resolve(client: &Client, resolvers: &[Url], server: &str) -> Option<Ipv4Addr> {
    for resolver in resolvers {
        let mut url = resolver.clone();
        url.query_pairs_mut()
            .append_pair("name", server)
            .append_pair("type", "A");
        if let Ok(response) = client.get(url).header("Accept", "application/dns-json").send().await
            && response.status().is_success()
            && let Ok(reply) = response.json::<Reply>().await
            && let Some(ip) = address(reply, server)
        {
            return Some(ip);
        }
    }
    None
}

fn eligible(node: &Value) -> Option<&str> {
    let host = node.get("server")?.as_str()?;
    (node.get("type")?.as_str()? == "tuic"
        && node.get("ip").and_then(Value::as_str).is_none_or(str::is_empty)
        && node.get("dialer-proxy").is_none()
        && host.parse::<IpAddr>().is_err()
        && host.trim_end_matches('.').contains('.')
        && !host.trim_end_matches('.').ends_with(".local")
        && !matches!(
            node.get("ip-version").and_then(Value::as_str),
            Some("ipv6" | "ipv6-prefer")
        ))
    .then_some(host)
}

pub(super) async fn apply(config: &mut Mapping, endpoints: &[Value]) {
    let resolvers: Vec<_> = endpoints
        .iter()
        .filter_map(Value::as_str)
        .filter_map(|s| Url::parse(s).ok())
        .filter(|u| u.scheme() == "https")
        .collect();
    let Some(nodes) = config.get_mut("proxies").and_then(Value::as_sequence_mut) else {
        return;
    };
    let hosts: BTreeSet<_> = nodes.iter().filter_map(eligible).map(str::to_owned).collect();
    if resolvers.is_empty() || hosts.is_empty() {
        return;
    }
    let Ok(client) = Client::builder()
        .no_proxy()
        .redirect(reqwest::redirect::Policy::none())
        .timeout(Duration::from_secs(2))
        .build()
    else {
        return;
    };
    let count = hosts.len();
    let lookups = stream::iter(hosts)
        .map(|host| {
            let client = &client;
            let resolvers = &resolvers;
            async move {
                let ip = resolve(client, resolvers, &host).await;
                (host, ip)
            }
        })
        .buffer_unordered(12);
    futures::pin_mut!(lookups);
    let mut resolved = HashMap::new();
    // A slow bootstrap resolver must not hold up offline startup or profile activation.
    let _ = tokio::time::timeout(Duration::from_secs(5), async {
        while let Some((host, ip)) = lookups.next().await {
            if let Some(ip) = ip {
                resolved.insert(host, ip);
            }
        }
    })
    .await;
    for node in nodes {
        if let Some(ip) = eligible(node).and_then(|s| resolved.get(s)) {
            node["ip"] = Value::from(ip.to_string());
        }
    }
    logging!(
        info,
        Type::Config,
        "Resolved stable TUIC endpoints for {}/{} hostnames",
        resolved.len(),
        count
    );
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn uses_the_lowest_public_a_from_the_requested_cname_chain() {
        let rec = |name: &str, kind, data: &str| Record {
            name: name.into(),
            kind,
            data: data.into(),
        };
        let reply = Reply {
            status: 0,
            answers: vec![
                rec("node.example.", 5, "pool.example."),
                rec("pool.example.", 1, "8.8.8.8"),
                rec("elsewhere.example.", 1, "1.1.1.1"),
                rec("pool.example.", 1, "127.0.0.1"),
                rec("pool.example.", 1, "8.8.4.4"),
            ],
        };
        assert_eq!(address(reply, "NODE.example"), Some(Ipv4Addr::new(8, 8, 4, 4)));
    }
}
