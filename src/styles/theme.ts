// Baraja: dos tintas (rojo y azul marino) sobre papel. Todo es color plano.
export const palette = {
    red: '#C42E1C',
    redDark: '#8F2417',
    redLine: '#DC6A5B',
    navy: '#14213D',
    paper: '#FAFAF7',
    soft: '#E9EAEB',
    line: '#DEDFE0',
    muted: '#565F72',
    off: '#7F8796',
};

// Cada peso es una familia propia: con fuentes cargadas, fontWeight no hace nada
// en Android salvo caer a la fuente del sistema.
export const fonts = {
    display: 'AlfaSlabOne_400Regular',
    medium: 'Archivo_500Medium',
    bold: 'Archivo_700Bold',
};

// Tamano para que la palabra mas larga quepa en el ancho dado sin partirse.
// 0.66 es el ancho medio de una letra de Alfa Slab One respecto a su tamano.
export const fitSize = (text: string, width: number, max: number, min = 16): number => {
    const longest = Math.max(1, ...text.split(/\s+/).map(part => part.length));
    return Math.max(min, Math.min(max, Math.floor(width / (longest * 0.66))));
};

// Igual, para textos que van siempre en una sola linea, como los nombres.
export const fitLine = (text: string, width: number, max: number, min = 14): number =>
    fitSize(text.replace(/\s/g, '_'), width, max, min);
