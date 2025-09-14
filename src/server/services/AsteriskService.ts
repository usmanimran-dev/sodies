import ARI from 'ari-client';
import { Pool } from 'pg';
import dotenv from 'dotenv';

dotenv.config();

class AsteriskService {
  private client: ARI.Client;
  private db: Pool;

  constructor() {
    // PostgreSQL connection
    this.db = new Pool({
      host: process.env.DB_HOST,
      port: Number(process.env.DB_PORT),
      database: process.env.DB_NAME,
      user: process.env.DB_USER,
      password: process.env.DB_PASSWORD,
    });

    // Connect to Asterisk ARI
    ARI.connect(
      process.env.ASTERISK_ARI_URL!,
      process.env.ASTERISK_ARI_USERNAME!,
      process.env.ASTERISK_ARI_PASSWORD!,
      (err, client) => {
        if (err) {
          console.error('Error connecting to ARI:', err);
          return;
        }
        this.client = client;
        this.registerEvents();
        client.start('my-app'); // Stasis application name
        console.log('Connected to ARI and listening...');
      }
    );
  }

  private registerEvents() {
    // Call started
    this.client.on('StasisStart', (_event, channel) => {
      console.log(`Call started on channel ${channel.name}`);
      // Example: Insert call start into DB
      this.db.query(
        'INSERT INTO calls(channel, status, start_time) VALUES($1, $2, NOW())',
        [channel.name, 'started']
      ).catch(console.error);
    });

    // Call ended
    this.client.on('StasisEnd', (_event, channel) => {
      console.log(`Call ended on channel ${channel.name}`);
      // Example: Update call end in DB
      this.db.query(
        'UPDATE calls SET status=$1, end_time=NOW() WHERE channel=$2',
        ['ended', channel.name]
      ).catch(console.error);
    });
  }
}

// Start the service
new AsteriskService();

