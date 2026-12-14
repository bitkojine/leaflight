import {createDemoServer} from './http.mjs'
const port=Number(process.argv.includes('--port')?process.argv[process.argv.indexOf('--port')+1]:process.env.PORT||3000)
createDemoServer().listen(port,'127.0.0.1')
