// Install/remove persistent Windows Filtering Platform rules for the browser
// WebRTC source-port policy. Build with the Windows SDK and an MSVC developer
// shell: cl /EHsc /std:c++17 windows-webrtc-guard.cpp fwpuclnt.lib ws2_32.lib
// advapi32.lib
#define WIN32_LEAN_AND_MEAN
#include <cstdio>
#include <fwpmu.h>
#include <sddl.h>
#include <string>
#include <windows.h>
#include <winsock2.h>
#include <ws2tcpip.h>

// These keys belong only to this tool, one per browser, family and protocol.
static GUID rule_key(unsigned slot) {
  return {0x18ee224b,
          0x4ff2,
          0x4d71,
          {0xb2, 0xba, 0x7f, 0xa2, 0x95, 0xc3, 0x47, static_cast<BYTE>(slot)}};
}

static DWORD install_rule(HANDLE engine, GUID key, FWP_BYTE_BLOB *app,
                          FWP_BYTE_BLOB *user, UINT32 tunnel_address, bool ipv6,
                          UINT8 protocol) {
  FWP_RANGE0 ports{};
  ports.valueLow.type = ports.valueHigh.type = FWP_UINT16;
  ports.valueLow.uint16 = 41100;
  ports.valueHigh.uint16 = 41227;
  FWPM_FILTER_CONDITION0 c[6]{};
  c[0].fieldKey = FWPM_CONDITION_ALE_APP_ID;
  c[0].conditionValue.type = FWP_BYTE_BLOB_TYPE;
  c[0].conditionValue.byteBlob = app;
  c[1].fieldKey = FWPM_CONDITION_ALE_USER_ID;
  c[1].conditionValue.type = FWP_SECURITY_DESCRIPTOR_TYPE;
  c[1].conditionValue.sd = user;
  c[2].fieldKey = FWPM_CONDITION_IP_PROTOCOL;
  c[2].conditionValue.type = FWP_UINT8;
  c[2].conditionValue.uint8 = protocol;
  c[3].fieldKey = FWPM_CONDITION_IP_LOCAL_PORT;
  c[3].matchType = FWP_MATCH_RANGE;
  c[3].conditionValue.type = FWP_RANGE_TYPE;
  c[3].conditionValue.rangeValue = &ports;
  c[4].fieldKey = FWPM_CONDITION_FLAGS;
  c[4].matchType = FWP_MATCH_FLAGS_NONE_SET;
  c[4].conditionValue.type = FWP_UINT32;
  c[4].conditionValue.uint32 = FWP_CONDITION_FLAG_IS_LOOPBACK;
  c[5].fieldKey = FWPM_CONDITION_IP_LOCAL_ADDRESS;
  c[5].matchType = FWP_MATCH_NOT_EQUAL;
  c[5].conditionValue.type = FWP_UINT32;
  c[5].conditionValue.uint32 = tunnel_address;
  FWPM_FILTER0 filter{};
  filter.filterKey = key;
  filter.displayData.name =
      const_cast<wchar_t *>(L"Clash - browser WebRTC tunnel only");
  filter.layerKey =
      ipv6 ? FWPM_LAYER_ALE_AUTH_CONNECT_V6 : FWPM_LAYER_ALE_AUTH_CONNECT_V4;
  filter.subLayerKey = FWPM_SUBLAYER_UNIVERSAL;
  filter.flags = FWPM_FILTER_FLAG_PERSISTENT;
  filter.action.type = FWP_ACTION_BLOCK;
  filter.filterCondition = c;
  filter.numFilterConditions =
      ipv6 ? 5 : 6; // This machine uses an IPv4-only TUN.
  return FwpmFilterAdd0(engine, &filter, nullptr, nullptr);
}

int wmain(int argc, wchar_t **argv) {
  const bool remove = argc == 2 && wcscmp(argv[1], L"--remove") == 0;
  if (!remove && !(argc == 6 && wcscmp(argv[1], L"--install") == 0)) {
    fwprintf(stderr, L"Use --remove or --install TUN-IPv4 user-SID "
                     L"chrome.exe-path msedge.exe-path\n");
    return 2;
  }
  IN_ADDR ip{};
  PSECURITY_DESCRIPTOR sd = nullptr;
  ULONG sd_size = 0;
  if (!remove) {
    PSID sid = nullptr;
    if (InetPtonW(AF_INET, argv[2], &ip) != 1 ||
        !ConvertStringSidToSidW(argv[3], &sid))
      return 2;
    LocalFree(sid);
    const std::wstring acl =
        std::wstring(L"D:(A;;0x00000001;;;") + argv[3] + L")";
    if (!ConvertStringSecurityDescriptorToSecurityDescriptorW(
            acl.c_str(), SDDL_REVISION_1, &sd, &sd_size))
      return 2;
  }
  FWP_BYTE_BLOB user{sd_size, static_cast<UINT8 *>(sd)};
  HANDLE engine = nullptr;
  DWORD result =
      FwpmEngineOpen0(nullptr, RPC_C_AUTHN_WINNT, nullptr, nullptr, &engine);
  if (result == ERROR_SUCCESS)
    result = FwpmTransactionBegin0(engine, 0);
  for (unsigned browser = 0; browser < 2 && result == ERROR_SUCCESS;
       ++browser) {
    FWP_BYTE_BLOB *app = nullptr;
    if (!remove)
      result = FwpmGetAppIdFromFileName0(argv[4 + browser], &app);
    for (unsigned i = 0; i < 4 && result == ERROR_SUCCESS; ++i) {
      GUID key = rule_key(browser * 4 + i);
      result = FwpmFilterDeleteByKey0(engine, &key);
      if (result == FWP_E_FILTER_NOT_FOUND)
        result = ERROR_SUCCESS;
      if (result == ERROR_SUCCESS && !remove)
        result = install_rule(engine, key, app, &user, ntohl(ip.s_addr), i >= 2,
                              i % 2 ? IPPROTO_TCP : IPPROTO_UDP);
    }
    if (app)
      FwpmFreeMemory0(reinterpret_cast<void **>(&app));
  }
  if (result == ERROR_SUCCESS)
    result = FwpmTransactionCommit0(engine);
  else if (engine)
    FwpmTransactionAbort0(engine);
  if (engine)
    FwpmEngineClose0(engine);
  if (sd)
    LocalFree(sd);
  if (result != ERROR_SUCCESS)
    fwprintf(stderr, L"WFP error 0x%08lx\n", result);
  return result == ERROR_SUCCESS ? 0 : 1;
}
