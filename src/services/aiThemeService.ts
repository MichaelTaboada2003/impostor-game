import { Theme, WordEntry } from '../types/game';
import { normalizeText } from '../data/undercover';

// Metro solo inyecta al bundle las variables con prefijo EXPO_PUBLIC_.
// Cualquier otro nombre (APY_GROP, GROQ_API_KEY, etc.) queda undefined en el APK.
const DEFAULT_GROQ_KEY = process.env.EXPO_PUBLIC_GROQ_API_KEY || '';

export interface GenerateThemeOptions {
    topic: string;
    vibe?: 'casual' | 'experto' | 'picante' | 'familiar';
    wordCount?: number;
    apiKey?: string;
    signal?: AbortSignal;
}

const REQUEST_TIMEOUT_MS = 30000;
const MIN_WORDS = 5;

// Error con un mensaje pensado para mostrarse tal cual a quien juega.
class AIThemeError extends Error {}

const messageForStatus = (status: number): string => {
    if (status === 401 || status === 403) return 'La clave de la IA no es válida o perdió sus permisos.';
    if (status === 429) return 'La IA recibió demasiadas peticiones. Espera un minuto y vuelve a intentarlo.';
    return 'El servicio de IA tuvo un problema. Inténtalo otra vez en un momento.';
};

// La respuesta es texto de un modelo: nada garantiza tipos, colores validos ni
// que no repita palabras. El color se guarda aunque la interfaz ya no lo use.
const toTheme = (parsed: any, topic: string): Theme => {
    const seen = new Set<string>();
    const words: WordEntry[] = (Array.isArray(parsed?.words) ? parsed.words : [])
        .map((w: any) => ({
            word: String(w?.word ?? '').trim(),
            hint: String(w?.hint ?? '').trim(),
            undercoverPair: w?.undercoverPair ? String(w.undercoverPair).trim() : undefined,
        }))
        .filter((w: WordEntry) => {
            const id = normalizeText(w.word);
            if (!id || seen.has(id)) return false;
            seen.add(id);
            return true;
        });
    if (words.length < MIN_WORDS) {
        throw new AIThemeError('La IA devolvió muy pocas palabras. Prueba con un tema más amplio.');
    }

    const icon = String(parsed.icon ?? '').trim();
    return {
        id: `ia_${Date.now()}_${normalizeText(topic).replace(/[^a-z0-9]+/g, '_')}`,
        name: String(parsed.name ?? '').trim() || topic,
        icon: icon && icon.length <= 8 ? icon : '✨',
        color: /^#[0-9a-f]{6}$/i.test(String(parsed.color)) ? parsed.color : '#8E44AD',
        words,
        isAiGenerated: true,
        createdAt: Date.now(),
        description: `Generado por IA sobre "${topic}"`,
    };
};

// Offline fallback theme templates in case of network unavailability

const OFFLINE_THEME_TEMPLATES: Record<string, Theme> = {
    'series-tv': {
        id: 'ia-series-tv',
        name: 'Series de TV',
        icon: '📺',
        color: '#E50914',
        isAiGenerated: true,
        words: [
            { word: 'Stranger Things', hint: 'Monstruos', undercoverPair: 'Dark' },
            { word: 'Breaking Bad', hint: 'Química', undercoverPair: 'Ozark' },
            { word: 'Juego de Tronos', hint: 'Dragones', undercoverPair: 'Vikingos' },
            { word: 'La Casa de Papel', hint: 'Máscaras', undercoverPair: 'Lupin' },
            { word: 'The Walking Dead', hint: 'Apocalipsis', undercoverPair: 'The Last of Us' },
            { word: 'Friends', hint: 'Café', undercoverPair: 'How I Met Your Mother' },
            { word: 'The Office', hint: 'Papel', undercoverPair: 'Parks and Recreation' },
            { word: 'Black Mirror', hint: 'Tecnología', undercoverPair: 'Love Death and Robots' },
            { word: 'Peaky Blinders', hint: 'Gángsters', undercoverPair: 'Boardwalk Empire' },
            { word: 'Squid Game', hint: 'Juegos', undercoverPair: 'Alice in Borderland' },
        ],
    },
    'futbol-mundial': {
        id: 'ia-futbol-mundial',
        name: 'Fútbol Mundial',
        icon: '⚽',
        color: '#27AE60',
        isAiGenerated: true,
        words: [
            { word: 'Messi', hint: 'Zurda', undercoverPair: 'Cristiano Ronaldo' },
            { word: 'Cristiano Ronaldo', hint: 'Potencia', undercoverPair: 'Messi' },
            { word: 'Neymar', hint: 'Magia', undercoverPair: 'Ronaldinho' },
            { word: 'Mbappé', hint: 'Velocidad', undercoverPair: 'Haaland' },
            { word: 'Real Madrid', hint: 'Copas', undercoverPair: 'Barcelona' },
            { word: 'Barcelona', hint: 'Toque', undercoverPair: 'Real Madrid' },
            { word: 'Mundial', hint: 'Naciones', undercoverPair: 'Champions League' },
            { word: 'Penal', hint: 'Doce pasos', undercoverPair: 'Tiro libre' },
            { word: 'Árbitro', hint: 'Silbato', undercoverPair: 'VAR' },
            { word: 'Estadio', hint: 'Tribunas', undercoverPair: 'Cancha' },
        ],
    },
};

export const aiThemeService = {
    /**
     * Generates a new theme using Groq LLM API
     */
    async generateTheme(options: GenerateThemeOptions): Promise<Theme> {
        const { topic, vibe = 'casual', wordCount = 18, apiKey, signal } = options;
        const key = apiKey?.trim() || DEFAULT_GROQ_KEY;

        const vibeInstructions: Record<string, string> = {
            casual: 'Palabras y conceptos divertidos, familiares y accesibles para cualquier jugador.',
            experto: 'Conceptos más específicos, detallados o desafiantes para jugadores conocedores.',
            picante: 'Conceptos atrevidos, jocosos y llenos de picardía para fiestas entre adultos.',
            familiar: 'Conceptos totalmente aptos para todas las edades y niños.',
        };

        const systemPrompt = `Eres un diseñador experto de juegos de mesa y fiesta como Impostor, Spyfall y Undercover.
Tu misión es generar una temática de juego divertida, personalizada y perfectamente equilibrada según el tema indicado por el usuario.

CONTEXTO CULTURAL Y AUDIENCIA:
- Los jugadores son de COLOMBIA y Latinoamérica.
- Todas las palabras deben ser 100% CONGRUENTES, POPULARES, COTIDIANAS y FÁCILES DE ADIVINAR en el contexto colombiano/latinoamericano.
- REGLA CRÍTICA: NUNCA incluyas conceptos oscuros, términos en idiomas extranjeros raros o comidas/objetos exóticos que nadie conoce en Colombia (por ejemplo: JAMÁS pongas 'Pho', 'Dim Sum', 'Falafel', 'Kebab', 'Bao', etc. En su lugar, prioriza cosas conocidas como 'Empanada', 'Arepa', 'Salchipapa', 'Bandeja Paisa', 'Hamburguesa', 'Perro Caliente', 'Ajiaco', 'Pizza', 'Sancocho', etc.).
- Si el tema es sobre música, cultura, lugares o vida cotidiana, prioriza referentes familiares en Colombia y Latinoamérica.

Debes responder EXCLUSIVAMENTE con un objeto JSON válido que cumpla esta estructura:
{
  "id": "slug-unico-en-minusculas-sin-espacios",
  "name": "Nombre Atractivo del Tema",
  "icon": "UN SOLO EMOJI APROPIADO",
  "color": "#HEXCOLOR (color vibrante y moderno como #6C5CE7, #FF4757, #00CEC9, #FD79A8, #E67E22, #9B59B6)",
  "words": [
    {
      "word": "Palabra o Concepto en Español (Claro, popular y reconocible)",
      "hint": "Pista sutil de 1 o 2 palabras para que el impostor pueda disimular",
      "undercoverPair": "Palabra similar o del mismo universo para modo Undercover"
    }
  ]
}

Reglas obligatorias:
1. Genera exactamente entre ${Math.max(12, wordCount - 2)} y ${wordCount + 2} palabras.
2. Cada palabra debe ser ampliamente conocida por cualquier persona en Colombia.
3. El campo 'hint' debe ser breve (1 a 2 palabras), ingenioso y sutil (no obvio pero que dé una idea de contexto).
4. El campo 'undercoverPair' debe ser otra palabra relacionada y parecida pero distinta.
5. El tono es: ${vibeInstructions[vibe] || vibeInstructions.casual}.
6. Devuelve ÚNICAMENTE el objeto JSON válido.`;

        const userPrompt = `Crea el tema para el juego Impostor sobre: "${topic}". Recuerda el contexto cultural de Colombia.`;


        // Sin key no tiene sentido llamar a la API: se salta directo al fallback offline
        const modelsToTry = key ? ['openai/gpt-oss-120b', 'openai/gpt-oss-20b'] : [];
        let message = 'Este build no incluye la clave de la IA.';

        for (const model of modelsToTry) {
            // Sin limite de tiempo, una red a medias dejaba la pantalla cargando para siempre.
            const controller = new AbortController();
            const cancel = () => controller.abort();
            const timeout = setTimeout(cancel, REQUEST_TIMEOUT_MS);
            signal?.addEventListener('abort', cancel);

            try {
                const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
                    method: 'POST',
                    headers: {
                        'Authorization': `Bearer ${key}`,
                        'Content-Type': 'application/json',
                    },
                    body: JSON.stringify({
                        model,
                        messages: [
                            { role: 'system', content: systemPrompt },
                            { role: 'user', content: userPrompt },
                        ],
                        response_format: { type: 'json_object' },
                        temperature: 0.7,
                    }),
                    signal: controller.signal,
                });

                if (!response.ok) {
                    console.warn(`Groq ${model} respondio ${response.status}`);
                    message = messageForStatus(response.status);
                    // Credencial inválida: reintentar con otro modelo da exactamente lo mismo
                    if (response.status === 401 || response.status === 403) break;
                    continue;
                }

                const content = (await response.json()).choices?.[0]?.message?.content;
                const json = String(content ?? '').trim().replace(/^```(?:json)?\s*/, '').replace(/\s*```$/, '');
                return toTheme(JSON.parse(json), topic);
            } catch (error) {
                if (signal?.aborted) throw error;
                console.warn(`Groq ${model} fallo:`, error);
                if (error instanceof AIThemeError) message = error.message;
                else if (error instanceof SyntaxError) message = 'La IA respondió algo que no se pudo leer. Inténtalo otra vez.';
                else if (controller.signal.aborted) message = 'La IA tardó demasiado en responder. Inténtalo otra vez.';
                else message = 'No hay conexión con la IA. Revisa tu internet e inténtalo otra vez.';
            } finally {
                clearTimeout(timeout);
                signal?.removeEventListener('abort', cancel);
            }
        }

        // Sin IA, un tema que coincida con las plantillas incluidas se puede jugar igual
        const normalized = normalizeText(topic);
        const offline = Object.values(OFFLINE_THEME_TEMPLATES).find(
            template => normalized.length >= 4 && normalizeText(template.name).includes(normalized)
        );
        if (offline) return offline;

        throw new AIThemeError(message);
    },
};
