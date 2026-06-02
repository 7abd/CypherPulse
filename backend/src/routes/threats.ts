import express, { Router, Request, Response } from 'express';
import { db } from '../config/firebase';

const router: Router = express.Router();

router.get('/', async (req: Request, res: Response) => {
  try {
    console.log('📥 Querying historical records from Firestore...');
    
    const snapshot = await db.collection('threats')
      .orderBy('timestamp', 'desc')
      .limit(20)
      .get();

    const historicThreats = snapshot.docs.map(doc => ({
      id: doc.id,
      ...doc.data()
    }));

    return res.status(200).json({ success: true, data: historicThreats });
  } catch (error: any) {
    console.error('❌ Firestore historical query failed:', error.message);
    return res.status(500).json({ success: false, error: error.message });
  }
});

export default router;