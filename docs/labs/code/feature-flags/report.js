// Shared by local.js and azure.js. Simulates 1,000 users for each ring.
async function report(manager) {
  const rings = { internal: ['internal'], beta: ['beta'], everyone: [] };

  for (const [ring, groups] of Object.entries(rings)) {
    let on = 0;
    for (let i = 0; i < 1000; i++) {
      if (await manager.isEnabled('NewCheckout', { userId: `user${i}`, groups })) on++;
    }
    console.log(`NewCheckout for ${ring.padEnd(8)}: ${(on / 10).toFixed(1)}% of users`);
  }

  const counts = {};
  for (let i = 0; i < 1000; i++) {
    const variant = await manager.getVariant('ButtonColour', { userId: `user${i}` });
    const name = variant?.name ?? 'none';
    counts[name] = (counts[name] || 0) + 1;
  }
  console.log('ButtonColour variants      :', counts);
}

module.exports = { report };
