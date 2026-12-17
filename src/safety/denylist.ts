// Hard denylist: apps the router never opens (password managers, system settings, security prompts).
// Copied from Orbit's computer-use safety layer; every target passes through it before anything runs.

/** Password vaults, system settings and security prompts. */
const DENIED_BUNDLES = new Set([
  'com.1password.1password',
  'com.agilebits.onepassword7',
  'com.agilebits.onepassword-osx',
  'com.bitwarden.desktop',
  'com.lastpass.LastPass',
  'com.dashlane.Dashlane',
  'com.dashlane.dashlanephonefinal',
  'com.apple.keychainaccess',
  'com.apple.Passwords',
  'com.apple.systempreferences',
  'com.apple.Settings',
  'com.apple.SecurityAgent',
  'com.apple.LocalAuthentication.UIAgent',
  'com.apple.coreservices.UIAgent',
])

/**
 * Windows: exe (lowercase) and package family (AUMID without the "!App"). Password
 * vaults, Windows Security, Settings, the UAC (`consent.exe`), the credentials dialog
 * and the lock screen. The UAC and the lock screen run on the secure desktop and would
 * not even be reachable — they stay here as a second lock.
 */
const DENIED_WIN_EXES = new Set([
  '1password.exe',
  'bitwarden.exe',
  'lastpass.exe',
  'dashlane.exe',
  'keepass.exe',
  'keepassxc.exe',
  'enpass.exe',
  'nordpass.exe',
  'securityhealthui.exe',
  'sechealthui.exe',
  'securityhealthhost.exe',
  'systemsettings.exe',
  'systemsettingsadminflows.exe',
  'useraccountcontrolsettings.exe',
  'consent.exe',
  'credentialuibroker.exe',
  'logonui.exe',
  'lockapp.exe',
  'control.exe',
])

const DENIED_WIN_PACKAGES = [
  'microsoft.sechealthui_',
  'windows.immersivecontrolpanel_',
  'microsoft.windows.secureassessmentbrowser_',
  'agilebits.1password',
]

/**
 * Linux: lowercase WM_CLASS / executable of password vaults and the privileged system
 * prompts (polkit agent, keyring, settings). Matched against the bundle id and the exe.
 */
const DENIED_LINUX_IDS = new Set([
  '1password',
  'bitwarden',
  'keepassxc',
  'keepass2',
  'enpass',
  'nordpass',
  'seahorse',
  'org.gnome.seahorse.application',
  'gnome-keyring-prompt',
  'gcr-prompter',
  'polkit-gnome-authentication-agent-1',
  'polkit-kde-authentication-agent-1',
  'lxqt-policykit-agent',
  'gnome-control-center',
  'org.gnome.settings',
  'systemsettings',
  'kcmshell5',
  'kcmshell6',
  'gnome-initial-setup',
])

/** Names the model may send instead of the bundle id. */
const DENIED_NAMES = [
  /1password/i,
  /bitwarden/i,
  /lastpass/i,
  /dashlane/i,
  /keychain/i,
  /^passwords?$/i,
  /^senhas$/i,
  /system (settings|preferences)/i,
  /ajustes do sistema/i,
  /prefer[eê]ncias do sistema/i,
  /keepass/i,
  /seahorse/i,
  /passwords and keys/i,
  /senhas e chaves/i,
  /authentication required/i,
  /autentica[cç][aã]o necess[aá]ria/i,
  /windows security/i,
  /seguran[cç]a do windows/i,
  /windows defender/i,
  /^(windows )?settings$/i,
  /^configura[cç][oõ]es( do windows)?$/i,
  /credential manager/i,
  /gerenciador de credenciais/i,
  /user account control/i,
  /controle de conta de usu[aá]rio/i,
  /^control panel$/i,
  /^painel de controle$/i,
]

function deniedWindowsId(id: string): boolean {
  const lower = id.trim().toLowerCase()
  if (DENIED_LINUX_IDS.has(lower)) return true
  if (DENIED_WIN_EXES.has(lower) || DENIED_WIN_EXES.has(`${lower}.exe`)) return true
  return DENIED_WIN_PACKAGES.some((prefix) => lower.startsWith(prefix))
}

export function isDeniedApp(app: { bundleId: string | null; name: string; exe?: string }): boolean {
  if (app.bundleId && (DENIED_BUNDLES.has(app.bundleId) || deniedWindowsId(app.bundleId))) return true
  if (app.exe && deniedWindowsId(app.exe)) return true
  return DENIED_NAMES.some((re) => re.test(app.name))
}

/** Version by free text (the `app` the model sent), used before resolving the app. */
export function isDeniedQuery(query: string): boolean {
  const q = query.trim()
  if (DENIED_BUNDLES.has(q) || deniedWindowsId(q)) return true
  return DENIED_NAMES.some((re) => re.test(q))
}
