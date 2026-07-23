module.exports = {
  apps: [
    {
      name: "bucket",
      cwd: __dirname,
      script: "node_modules/next/dist/bin/next",
      args: "start -p 3002 -H 127.0.0.1",
      env: {
        NODE_ENV: "production",
      },
    },
  ],
};