globalThis.ScamGraphConfig = Object.freeze({
  apiBaseUrl: 'http://localhost:8000',
  frontendBaseUrl: 'http://localhost:5173',
  controlledDemoHost: 'controlled.fake-demo.example',
  fixtureOrigin: 'http://127.0.0.1:4174',
})

globalThis.scamGraphCheckTarget = (value) => {
  try {
    const url = new URL(value)
    const { apiBaseUrl, controlledDemoHost, fixtureOrigin } = globalThis.ScamGraphConfig
    const fixture = url.origin === fixtureOrigin
    if (!fixture && !(url.hostname === controlledDemoHost && url.origin === `https://${controlledDemoHost}`)) {
      return null
    }
    return {
      url: `${url.origin}${url.pathname}`,
      apiBaseUrl: fixture ? fixtureOrigin : apiBaseUrl,
      fixture,
    }
  } catch {
    return null
  }
}
