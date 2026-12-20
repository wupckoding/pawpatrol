export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { bootstrap } = await import("./lib/bootstrap");
    // O banco pode demorar alguns segundos para aceitar conexões no primeiro boot.
    for (let attempt = 1; attempt <= 10; attempt++) {
      try {
        await bootstrap();
        return;
      } catch (e) {
        console.error(`[pawpatrol] banco indisponível (tentativa ${attempt}/10):`, (e as Error).message);
        await new Promise((r) => setTimeout(r, 3000));
      }
    }
  }
}
