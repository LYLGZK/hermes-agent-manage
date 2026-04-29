const args = process.argv.slice(2);

// 默认值
const port = args.find(a => a.startsWith('--port='))?.split('=')[1] || '4173';
const host = args.find(a => a.startsWith('--host='))?.split('=')[1] || '0.0.0.0';

module.exports = {
  apps: [
    {
      name: "icourt-skill-hub",
      script: "npx",
      args: `vite preview --host ${host} --port ${port}`,
      env: {
        NODE_ENV: "production"
      },
      autorestart: true,
      watch: false,
      max_memory_restart: "300M"
    }
  ]
};