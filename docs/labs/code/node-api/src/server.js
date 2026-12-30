const { createApp } = require('./app');

const port = process.env.PORT || 8080;
const server = createApp().listen(port, () => console.log(`Listening on ${port}`));

// Finish open requests before stopping. Rolling updates depend on this.
process.on('SIGTERM', () => server.close(() => process.exit(0)));
