const functions = require("firebase-functions");
const admin = require("firebase-admin");
const axios = require("axios");

admin.initializeApp();

// --- CONFIGURACIÓN DE CLAVES SECRETAS ---
// IMPORTANTE: Pega aquí tu clave de API de Gemini.
const GEMINI_API_KEY = "PEGA_AQUÍ_TU_CLAVE_DE_API_DE_GEMINI";
const GEMINI_API_URL = `https://generativelanguage.googleapis.com/v1beta/models/gemini-pro:generateContent?key=${GEMINI_API_KEY}`;


// --- FUNCIÓN PARA RESUMEN DE CHAT CON IA ---
exports.summarizeChat = functions.https.onCall(async (data, context) => {
  // Verificación de autenticación
  if (!context.auth) {
    throw new functions.https.HttpsError(
        "unauthenticated",
        "La función debe ser llamada por un usuario autenticado.",
    );
  }

  const {chatContent, dateRange} = data;
  if (!chatContent) {
    throw new functions.https.HttpsError(
        "invalid-argument",
        "La función debe ser llamada con un 'chatContent'.",
    );
  }

  // Formatea el historial del chat para la IA
  const formattedContent = chatContent
      .map((msg) => `${msg.senderId === context.auth.uid ? "Yo" : "Usuario"}: ${msg.text}`)
      .join("\n");

  const prompt = `
    Eres un asistente experto en analizar conversaciones de chat.
    Analiza el siguiente chat y proporciona un resumen, acciones sugeridas y un análisis predictivo.
    El resumen debe basarse en la conversación que tuvo lugar entre ${dateRange.start} y ${dateRange.end}.
    Responde en formato JSON.

    CONVERSACIÓN:
    ---
    ${formattedContent}
    ---

    FORMATO DE RESPUESTA JSON:
    {
      "summary": "Un resumen conciso de los puntos clave.",
      "suggestedActions": ["Una acción sugerida.", "Otra acción sugerida."],
      "predictiveAnalysis": "Un breve análisis predictivo basado en la conversación."
    }
  `;

  try {
    const response = await axios.post(GEMINI_API_URL, {
      contents: [{parts: [{text: prompt}]}],
    });
    
    // Extrae y parsea la respuesta JSON de Gemini
    const rawResponse = response.data.candidates[0].content.parts[0].text.replace(/```json/g, '').replace(/```/g, '');
    return JSON.parse(rawResponse);

  } catch (error) {
    console.error("Error al llamar a la API de Gemini:", error);
    throw new functions.https.HttpsError(
        "internal",
        "No se pudo generar el resumen.",
    );
  }
});
