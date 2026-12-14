import express, { Router, Request, Response } from 'express';
import * as admin from 'firebase-admin';
import { Server as SocketIOServer } from 'socket.io';
import { db } from '../config/firebase';

const allowedStatuses = ['active', 'investigating', 'blocked', 'resolved'] as const;
type ThreatStatus = (typeof allowedStatuses)[number];

const isThreatStatus = (status: unknown): status is ThreatStatus =>
  typeof status === 'string' && allowedStatuses.includes(status as ThreatStatus);

const createThreatRoutes = (io: SocketIOServer): Router => {
  const router: Router = express.Router();

  router.get('/', async (_req: Request, res: Response) => {
    try {
      console.log('Querying historical threat records from Firestore...');

      const snapshot = await db
        .collection('threats')
        .orderBy('timestamp', 'desc')
        .limit(20)
        .get();

      const historicThreats = snapshot.docs.map((doc) => ({
        id: doc.id,
        ...doc.data(),
      }));

      return res.status(200).json({ success: true, data: historicThreats });
    } catch (error: any) {
      console.error('Firestore historical query failed:', error.message);
      return res.status(500).json({
        success: false,
        error: 'Unable to load threat history',
      });
    }
  });

  router.patch('/:id/status', async (req: Request, res: Response) => {
    const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
    const { status } = req.body;

    if (!isThreatStatus(status)) {
      return res.status(400).json({
        success: false,
        error: `Status must be one of: ${allowedStatuses.join(', ')}`,
      });
    }

    try {
      const docRef = db.collection('threats').doc(id);
      const snapshot = await docRef.get();

      if (!snapshot.exists) {
        return res.status(404).json({
          success: false,
          error: 'Threat not found',
        });
      }

      await docRef.update({
        status,
        updatedAt: admin.firestore.FieldValue.serverTimestamp(),
      });

      const updatedSnapshot = await docRef.get();
      const updatedThreat = {
        id: updatedSnapshot.id,
        ...updatedSnapshot.data(),
      };

      io.emit('threat-updated', updatedThreat);

      return res.status(200).json({
        success: true,
        data: updatedThreat,
      });
    } catch (error: any) {
      console.error('Threat status update failed:', error.message);
      return res.status(500).json({
        success: false,
        error: 'Unable to update threat status',
      });
    }
  });

  return router;
};

export default createThreatRoutes;
