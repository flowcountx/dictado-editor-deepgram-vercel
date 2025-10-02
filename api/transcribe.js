import { createClient } from '@deepgram/sdk';

// Configuración para que Vercel no parsee el body, necesitamos el stream raw
export const config = {
    api: {
        bodyParser: false,
    },
};

// Función para obtener el buffer de la petición
async function getAudioBuffer(req) {
    return new Promise((resolve, reject) => {
        const chunks = [];
        req.on('data', chunk => {
            chunks.push(chunk);
        });
        req.on('end', () => {
            resolve(Buffer.concat(chunks));
        });
        req.on('error', reject);
    });
}

export default async function handler(request, response) {
    // Solo permitimos peticiones POST
    if (request.method !== 'POST') {
        response.setHeader('Allow', 'POST');
        return response.status(405).end('Method Not Allowed');
    }

    // Inicializamos el cliente de Deepgram
    // Asegúrate de tener la variable DEEPGRAM_API_KEY en tu entorno de Vercel
    const deepgram = createClient(process.env.DEEPGRAM_API_KEY);

    // Obtenemos la opción de puntuación desde la URL (ej: /api/transcribe?punctuate=true)
    const punctuate = request.query.punctuate === 'true';
    
    console.log(`LOG: Recibida petición de transcripción. Puntuación automática: ${punctuate}`);

    try {
        const audioBuffer = await getAudioBuffer(request);

        const { result, error } = await deepgram.listen.prerecorded.transcribeFile(
            audioBuffer,
            {
                model: 'nova-3',
                language: 'es',
                smart_format: punctuate,
            }
        );

        if (error) {
            console.error("LOG: Error de Deepgram:", error);
            return response.status(500).json({ error: error.message });
        }

        const transcript = result.results.channels[0].alternatives[0].transcript;
        console.log("LOG: Transcripción exitosa:", transcript);
        
        // Enviamos la respuesta como JSON
        response.status(200).json({ transcript });

    } catch (e) {
        console.error("LOG: Error catastrófico en /api/transcribe:", e);
        response.status(500).json({ error: 'Error interno del servidor.' });
    }
}