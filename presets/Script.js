// The manual selector is the common outbound for proxied traffic and DNS.
function main(config) {
  var groups = config['proxy-groups'] || [];
  var junk = /官网|已用|剩余流量|到期|免费|测试/;
  var proxyGroup = '🚀 节点选择';
  var nodes = (config.proxies || []).filter(function (p) {
    return p.name && !junk.test(p.name) && !/^(direct|reject|dns|pass)$/i.test(p.type);
  }).map(function (p) { return p.name; });
  var providers = Object.keys(config['proxy-providers'] || {});
  var selector = {name: proxyGroup, type: 'select', proxies: nodes};
  if (providers.length) { selector.use = providers; selector['exclude-type'] = 'Direct|Reject|Pass|Dns'; }
  if (!nodes.length && !providers.length) selector.proxies = ['REJECT'];

  var originalGroups = Object.create(null);
  groups.forEach(function (g) { originalGroups[g.name] = true; });
  config['proxy-groups'] = groups.filter(function (g) {
    return g.name !== proxyGroup && g.name !== 'Manual-Exit' && g.name !== 'AI-Proxy-Only' && g.name !== 'AI-Auto';
  }).map(function (g) { g.hidden = true; return g; });
  config['proxy-groups'].unshift(selector);
  config['proxy-groups'].push({name:'Manual-Exit',type:'select',hidden:true,proxies:[proxyGroup]});
  // 3. Build 7-layer deduplicated rule set (track type+payload to avoid dead rules).
  var rules = [];
  var seenKeys = Object.create(null);

  function ruleKey(rule) {
    var parts = rule.split(",");
    return parts.length >= 2 ? parts[0].trim() + "," + parts[1].trim() : rule.trim();
  }

  function addRule(rule) {
    var key = ruleKey(rule);
    if (!seenKeys[key]) {
      seenKeys[key] = true;
      rules.push(rule);
    }
  }

  function addSuffixes(domains, target) {
    domains.split(/\s+/).filter(Boolean).forEach(function (domain) {
      addRule("DOMAIN-SUFFIX," + domain + "," + target);
    });
  }

  // Layer 1: Private & LAN direct (highest priority, no-resolve for CIDRs)
  [
    "GEOSITE,private,DIRECT",
    "IP-CIDR,127.0.0.0/8,DIRECT,no-resolve",
    "IP-CIDR,10.0.0.0/8,DIRECT,no-resolve",
    "IP-CIDR,172.16.0.0/12,DIRECT,no-resolve",
    "IP-CIDR,192.168.0.0/16,DIRECT,no-resolve",
    "IP-CIDR,169.254.0.0/16,DIRECT,no-resolve",
    "IP-CIDR6,::1/128,DIRECT,no-resolve",
    "IP-CIDR6,fc00::/7,DIRECT,no-resolve",
    "IP-CIDR6,fe80::/10,DIRECT,no-resolve",
  ].forEach(addRule);

  // Layer 2: Datadog telemetry reject
  addRule("DOMAIN,http-intake.logs.us5.datadoghq.com,REJECT");
  addRule("DOMAIN,browser-intake-us5.datadoghq.com,REJECT");

  // AI and developer services follow the manual selection.
  addSuffixes(
    "openai.com chatgpt.com oaistatic.com oaiusercontent.com sora.com " +
    "anthropic.com claude.ai claude.com claudeusercontent.com " +
    "cursor.com cursor.sh cursorapi.com cursor-cdn.com " +
    "perplexity.ai pplx.ai poe.com grok.com x.ai " +
    "aistudio.google.com generativelanguage.googleapis.com gemini.google.com " +
    "deepmind.google notebooklm.google notebooklm.google.com " +
    "huggingface.co hf.co replicate.com together.ai together.xyz " +
    "midjourney.com runwayml.com runway.com suno.com suno.ai " +
    "elevenlabs.io lmarena.ai arena.ai windsurf.com windsurf.ai codeium.com " +
    "googleapis.com gstatic.com googleusercontent.com accounts.google.com google.com " +
    "openaiapi-site.azureedge.net auth0.com " +
    "registry.npmjs.org raw.githubusercontent.com storage.googleapis.com " +
    "githubcopilot.com githubcopilot.net copilot.microsoft.com",
    proxyGroup
  );
  addRule("GEOSITE,category-ai-!cn," + proxyGroup);

  // Layer 4: Domestic services, CDNs & Microsoft domestic-friendly domains (exclude onedrive/live)
  addSuffixes(
    "microsoft.com microsoftonline.com windowsupdate.com windows.com " +
    "office.com office.net office365.com sharepoint.com msftconnecttest.com msftncsi.com",
    "DIRECT"
  );
  addSuffixes(
    "qq.com qpic.cn qlogo.cn gtimg.com idqqimg.com tencent.com tencent-cloud.net " +
    "myqcloud.com qcloud.com weixin.com wechat.com weiyun.com " +
    "taobao.com tmall.com alicdn.com alipay.com alipayobjects.com alibaba.com " +
    "aliyun.com aliyuncs.com aliyundrive.com alipan.com 115.com 115cdn.com " +
    "baidu.com baidupcs.com baidubcr.com bdstatic.com bcebos.com bcevod.com " +
    "jd.com jd.hk 360buyimg.com jcloudcs.com pinduoduo.com pddpic.com " +
    "meituan.com meituan.net dianping.com dpfile.com ele.me " +
    "weibo.com weibo.cn sina.com.cn sinaimg.cn zhihu.com zhimg.com " +
    "xiaohongshu.com xhscdn.com xhslink.com coolapk.com coolapkmarket.com " +
    "bytedance.com byteimg.com pstatp.com snssdk.com zijieapi.com " +
    "feishu.cn feishucdn.com volcengine.com volces.com " +
    "doubao.com deepseek.com moonshot.cn moonshot.ai kimi.com kimi.ai " +
    "zhipuai.cn bigmodel.cn chatglm.cn minimax.io minimax.chat hailuoai.com " +
    "qwen.ai tongyi.com tongyi.aliyun.com z.ai " +
    "huawei.com hihonor.com xiaomi.com mi.com mi-img.com vivo.com oppo.com " +
    "360.cn 360safe.com 360tpcdn.com 360totalsecurity.com " +
    "ucloud.cn ucloudapi.com youzy.cn",
    "DIRECT"
  );
  addSuffixes(
    "bilibili.com bilibili.cn bilivideo.com bilivideo.cn biliapi.com biliapi.net " +
    "hdslb.com bilicdn1.com acgvideo.com acg.tv b23.tv " +
    "douyin.com douyincdn.com douyinpic.com douyinstatic.com douyinvod.com " +
    "idouyinvod.com amemv.com bytetos.com bytecdn.cn bytetcc.com " +
    "kuaishou.com kuaishouzt.com kwimgs.com gifshow.com ksapisrv.com " +
    "iqiyi.com iqiyipic.com qiyi.com qiyipic.com qy.net " +
    "youku.com ykimg.com tudou.com mgtv.com hitv.com hunantv.com " +
    "v.qq.com video.qq.com vv.video.qq.com cctv.com cctv.cn cntv.cn " +
    "douyu.com douyucdn.cn douyucdn2.cn huya.com msstatic.com " +
    "music.163.com music.126.net 163.com 126.net 127.net " +
    "kugou.com kugou.net kuwo.cn kuwo.com lrts.me lizhi.fm ximalaya.com xmcdn.com " +
    "migu.cn miguvideo.com migumusic.com cmvideo.cn " +
    "mihoyo.com miyoushe.com 4399.com 4399.cn 7k7k.com",
    "DIRECT"
  );
  addSuffixes(
    "quark.cn uc.cn ucweb.com myquark.cn quarksc.com " +
    "xunlei.com thunderurl.com sandai.net sjjclk.com " +
    "lanzou.com lanzoui.com lanzoux.com lanzouy.com lanzoub.com lanzoug.com lanzouj.com " +
    "lanzoul.com lanzoup.com lanzout.com lanzouv.com lanzn.com " +
    "123pan.com 123pan.cn 123684.com 123865.com 123912.com 123952.com 123957.com " +
    "cloud.189.cn ctfile.com 400gb.com 9pan.com yifile.com " +
    "jianguoyun.com nutstore.net wps.cn wps.com kdocs.cn " +
    "cowtransfer.com wenshushu.cn 139.com 10086.cn " +
    "upyun.com upaiyun.com qiniu.com qiniucdn.com qiniudn.com clouddn.com " +
    "qbox.me qiniuapi.com qiniuio.com dnspod.cn chinacache.com wangsu.com",
    "DIRECT"
  );

  // Layer 5: Overseas services (OneDrive, Live, GitHub, Microsoft general, SaaS) -> 🚀 节点选择
  addSuffixes("onedrive.com live.com github.com githubassets.com githubusercontent.com", proxyGroup);
  ["github", "google", "microsoft", "apple", "telegram", "youtube", "netflix", "spotify"].forEach(function (cat) {
    addRule("GEOSITE," + cat + "," + proxyGroup);
  });
  addSuffixes(
    "discord.com discord.gg discordapp.com discordapp.net discord.media " +
    "reddit.com redd.it redditstatic.com redditmedia.com " +
    "x.com twitter.com twimg.com facebook.com fbcdn.net instagram.com cdninstagram.com " +
    "whatsapp.com whatsapp.net tiktok.com tiktokcdn.com tiktokv.com " +
    "notion.so notion.com notion.site notionusercontent.com obsidian.md " +
    "figma.com figmausercontent.com canva.com canva.dev " +
    "dropbox.com dropboxapi.com dropboxusercontent.com " +
    "mega.nz mega.io mega.co.nz proton.me protonmail.com " +
    "vercel.com vercel.app netlify.com netlify.app npmjs.com npmjs.org pypi.org pythonhosted.org " +
    "docker.com docker.io dockerstatic.com slack.com slack-edge.com zoom.us",
    proxyGroup
  );

  // Layer 6: Broad CN / non-CN GeoSite separation
  addRule("GEOSITE,cn,DIRECT");
  addRule("GEOSITE,geolocation-!cn," + proxyGroup);

  // Layer 7: Non-conflicting subscription rules + GeoIP/MATCH fallback
  (config.rules || []).forEach(function (rule) {
    if (!/^MATCH,/.test(rule) && !/^GEOIP,CN,/.test(rule)) {
      var parts = rule.split(',');
      var idx = parts.length - 1;
      while (idx > 0 && /^(no-resolve|src)$/.test(parts[idx])) idx--;
      var target = parts[idx];
      if (target === '🎯 全球直连') parts[idx] = 'DIRECT';
      else if (target === '🛑 全球拦截') parts[idx] = 'REJECT';
      else if (originalGroups[target] || nodes.indexOf(target) !== -1) parts[idx] = proxyGroup;
      addRule(parts.join(','));
    }
  });
  rules.push("GEOIP,CN,DIRECT");
  rules.push("MATCH," + proxyGroup);

  rules.unshift("AND,((PROCESS-PATH,C:\\Program Files\\Clash\\verge-mihomo.exe),(NETWORK,UDP),(DST-PORT,443)),DIRECT");
  // The browser policy reserves this UDP port range for WebRTC. Match even when process lookup is unavailable.
  rules.unshift("AND,((NETWORK,UDP),(SRC-PORT,41100-41227))," + proxyGroup);
  config.rules = rules;
  delete config["global-client-fingerprint"];
  config.mode = "rule";
  return config;
}
