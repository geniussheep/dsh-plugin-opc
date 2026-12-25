export interface WorkOpcAuthWindowBridge {
  open(url: string): Promise<void>
  close(): Promise<void>
  onClosed(listener: () => void): () => void
}

export function getEmbeddedAuthWindow(): WorkOpcAuthWindowBridge | undefined {
  return (globalThis as { __WORKOPC_AUTH_WINDOW__?: WorkOpcAuthWindowBridge }).__WORKOPC_AUTH_WINDOW__
}

export async function startEnterpriseLogin(
  api: { startLogin(): Promise<string>; startLoginEmbedded?(): Promise<string> },
): Promise<string | undefined> {
  const bridge = getEmbeddedAuthWindow()
  const raw = bridge && api.startLoginEmbedded ? await api.startLoginEmbedded() : await api.startLogin()
  let authorizeUrl: string | undefined
  try {
    const parsed = JSON.parse(raw) as { authorizeUrl?: unknown }
    if (typeof parsed.authorizeUrl === 'string' && parsed.authorizeUrl) authorizeUrl = parsed.authorizeUrl
  } catch {
    authorizeUrl = undefined
  }
  if (bridge && authorizeUrl) {
    await bridge.open(authorizeUrl)
  }
  return authorizeUrl
}
