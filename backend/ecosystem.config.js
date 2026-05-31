module.exports = {
  apps: [
    {
      name: "contextforge-api",
      script: "server.js",
      instances: "max",          // Use all CPU cores
      exec_mode: "cluster",
      watch: false,
      max_memory_restart: "500M",
      env: {
        NODE_ENV: "production",
        PORT: 3001,
      },
      error_file: "./logs/err.log",
      out_file: "./logs/out.log",
      log_date_format: "YYYY-MM-DD HH:mm:ss",

      restart_delay: 1000,
      max_restarts: 10,
      min_uptime: "5s",
    },
  ],
};
