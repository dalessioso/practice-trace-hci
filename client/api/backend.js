import { createServer } from 'node:http';
import { createApp } from '../../server/dist/app.js';
import { createSocketServer } from '../../server/dist/sockets/index.js';

const server = createServer(createApp());
createSocketServer(server);
export default server;
