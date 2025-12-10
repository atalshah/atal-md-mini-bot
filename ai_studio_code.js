const { default: makeWASocket, useMultiFileAuthState, DisconnectReason } = require('@whiskeysockets/baileys');
const pino = require('pino');
const qrcode = require('qrcode-terminal');

async function connectToWhatsApp() {
    // Auth state manage karne ke liye (taake baar baar scan na karna pade)
    const { state, saveCreds } = await useMultiFileAuthState('auth_info_baileys');

    const sock = makeWASocket({
        logger: pino({ level: 'silent' }),
        printQRInTerminal: true, // Terminal me QR code dikhane ke liye
        auth: state,
    });

    // Connection update handle karna
    sock.ev.on('connection.update', (update) => {
        const { connection, lastDisconnect, qr } = update;

        if (qr) {
            console.log('QR Code scan karein:');
            qrcode.generate(qr, { small: true });
        }

        if (connection === 'close') {
            const shouldReconnect = lastDisconnect.error?.output?.statusCode !== DisconnectReason.loggedOut;
            console.log('Connection band ho gaya. Reconnecting:', shouldReconnect);
            // Agar logout nahi kiya toh dubara connect karo
            if (shouldReconnect) {
                connectToWhatsApp();
            }
        } else if (connection === 'open') {
            console.log('✅ WhatsApp se connect ho gaya!');
        }
    });

    // Messages read karna
    sock.ev.on('messages.upsert', async ({ messages }) => {
        const m = messages[0];

        if (!m.message) return; // Agar message khali hai toh return
        if (m.key.fromMe) return; // Agar khud ka message hai toh ignore karein

        // Message text nikalna (Conversation ya Extended Text se)
        const messageType = Object.keys(m.message)[0];
        const text = m.message.conversation || m.message[messageType].text;

        console.log("Message aaya:", text);

        // --- COMMANDS ---
        
        // Agar koi ".hi" likhe
        if (text && text.toLowerCase() === '.hi') {
            await sock.sendMessage(m.key.remoteJid, { text: 'Hello! Main apka Bot hoon. 🤖' });
        }

        // Agar koi ".menu" likhe
        if (text && text.toLowerCase() === '.menu') {
            await sock.sendMessage(m.key.remoteJid, { 
                text: '📋 *Menu List:*\n\n1. .hi\n2. .ping\n3. .owner' 
            });
        }
        
        // Agar koi ".ping" likhe
        if (text && text.toLowerCase() === '.ping') {
            await sock.sendMessage(m.key.remoteJid, { text: 'Pong! 🏓 Speed mast hai.' });
        }
    });

    // Credentials save karna
    sock.ev.on('creds.update', saveCreds);
}

// Function start karna
connectToWhatsApp();