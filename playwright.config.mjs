export default {
  testDir: './scripts',
  testMatch: 'marketplace.spec.mjs',
  webServer: {command:'npm run dev -- --port 3000',url:'http://127.0.0.1:3000/',reuseExistingServer:false},
  use: {browserName:'chromium'}
}
