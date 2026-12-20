export type TokenPair = {
  accessToken: string
  refreshToken: string
  accessExpiresAt: number
  absoluteExpiresAt: number
}

export type RefreshTokens = (singleUseRefreshToken: string) => Promise<TokenPair>

const REFRESH_MARGIN_MS = 30_000

export class SessionManager {
  private session: TokenPair | null = null
  private refreshPromise: Promise<string> | null = null
  private expiryTimer: number | null = null

  constructor(
    private readonly refreshTokens: RefreshTokens,
    private readonly onSessionExpired: () => void,
  ) {}

  setSession(session: TokenPair) {
    this.session = session
    this.scheduleAbsoluteExpiry()
  }

  clear() {
    this.session = null
    this.refreshPromise = null
    if (this.expiryTimer !== null) window.clearTimeout(this.expiryTimer)
    this.expiryTimer = null
  }

  async getAccessToken() {
    if (!this.session || Date.now() >= this.session.absoluteExpiresAt) {
      this.expire()
      throw new Error('SESSION_EXPIRED')
    }

    if (Date.now() < this.session.accessExpiresAt - REFRESH_MARGIN_MS) {
      return this.session.accessToken
    }

    return this.refresh()
  }

  async authorizedFetch(input: RequestInfo | URL, init: RequestInit = {}) {
    const token = await this.getAccessToken()
    return fetch(input, {
      ...init,
      credentials: 'omit',
      headers: { ...init.headers, Authorization: `Bearer ${token}` },
    })
  }

  private refresh() {
    if (this.refreshPromise) return this.refreshPromise
    if (!this.session) return Promise.reject(new Error('SESSION_EXPIRED'))

    const refreshToken = this.session.refreshToken
    this.refreshPromise = this.refreshTokens(refreshToken)
      .then((nextSession) => {
        this.setSession(nextSession)
        return nextSession.accessToken
      })
      .catch((error) => {
        this.expire()
        throw error
      })
      .finally(() => {
        this.refreshPromise = null
      })

    return this.refreshPromise
  }

  private scheduleAbsoluteExpiry() {
    if (!this.session) return
    if (this.expiryTimer !== null) window.clearTimeout(this.expiryTimer)
    const remaining = this.session.absoluteExpiresAt - Date.now()
    if (remaining <= 0) return this.expire()
    this.expiryTimer = window.setTimeout(() => this.expire(), remaining)
  }

  private expire() {
    this.clear()
    this.onSessionExpired()
  }
}
