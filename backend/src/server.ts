import path from 'path';
import fs from 'fs';
import dotenv from 'dotenv';

const envPath = fs.existsSync(path.resolve(process.cwd(), '.env.local'))
  ? path.resolve(process.cwd(), '.env.local')
  : path.resolve(process.cwd(), '.env');

dotenv.config({ path: envPath });

import express from 'express';
import http from 'http';
import { Server as SocketIOServer } from 'socket.io';
import cors from 'cors';

import './config/firebase';

const app = express();
const server = http.createServer(app);

app.use(cors());

app.use(express.json());
const io: SocketIOServer = new SocketIOServer(server, {
  cors: {
    origin: ["http://localhost:3000", "http://10.154.118.76:3001"],
    methods: ["GET", "POST"]
  }
});

import { startThreatSimulation } from './services/threatService';

startThreatSimulation(io);
import baseSocketHandler from './sockets/base';
baseSocketHandler(io);

import firestoreTestRoutes from './routes/firestoreTest';
app.use('/api', firestoreTestRoutes);

import threatRoutes from './routes/threats';

app.use('/api/threats', threatRoutes);

app.get('/', (_req, res) => {
  res.json({ name: 'CypherPulse API', status: 'running' });
});

const PORT = process.env.PORT || 3001;

server.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
