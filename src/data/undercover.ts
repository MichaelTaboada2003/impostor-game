import { Theme, WordEntry } from '../types/game';

// Familias de palabras parecidas por tematica. En modo Undercover el infiltrado
// recibe otra palabra de la misma familia: lo bastante cercana para confundirse,
// lo bastante distinta para delatarse. Las comparaciones ignoran las tildes.
const FAMILIES: Record<string, string[]> = {
    animales: [
        'Perro|Lobo|Zorro', 'Gato|Tigre|León|Pantera', 'Elefante|Rinoceronte|Hipopótamo',
        'Jirafa|Camello', 'Cebra|Caballo', 'Mono|Gorila|Koala|Canguro', 'Serpiente|Cocodrilo|Tortuga',
        'Águila|Búho|Loro', 'Delfín|Tiburón|Ballena', 'Oso|Koala|Gorila', 'Conejo|Canguro',
        'Vaca|Cerdo|Oveja|Caballo', 'Gallina|Pato|Pingüino',
    ],
    comidas: [
        'Pizza|Lasaña|Pasta', 'Hamburguesa|Perro Caliente|Sandwich', 'Salchipapa|Chuzo Desgranado|Perro Caliente',
        'Empanada|Arepa con Queso', 'Bandeja Paisa|Lechona', 'Ajiaco|Sancocho|Mondongo', 'Chicharrón|Costillitas BBQ',
        'Buñuelo|Pandebono', 'Tamal|Lechona', 'Arroz con Pollo|Pollo Frito', 'Tacos|Quesadilla|Nachos',
        'Sushi|Ceviche|Pescado Frito', 'Waffle|Panqueques|Helado', 'Omelette|Quesadilla',
    ],
    deportes: [
        'Fútbol|Microfútbol|Rugby', 'Tenis|Pádel|Ping pong', 'Baloncesto|Voleibol', 'Béisbol|Golf',
        'Natación|Surf', 'Atletismo|Ciclismo|Automovilismo', 'Boxeo|Karate|Taekwondo', 'Bolos|Tejo|Billar',
        'Patinaje|Skate|Surf', 'Gimnasia|Escalada', 'Ajedrez|Billar',
    ],
    peliculas: [
        'Titanic|Piratas del Caribe', 'Avatar|Star Wars|Matrix', 'Harry Potter|Star Wars', 'El Padrino|Gladiador',
        'Jurassic Park|Indiana Jones', 'Forrest Gump|Rocky|Gladiador', 'El Rey León|Madagascar',
        'Toy Story|Up|Buscando a Nemo', 'Frozen|Coco|Shrek', 'Los Vengadores|Thor|Hulk|Iron Man',
        'Spider-Man|Batman|Superman', 'Rápidos y Furiosos|Misión Imposible|James Bond',
    ],
    paises: [
        'España|Portugal|Italia', 'Francia|Inglaterra|Alemania', 'México|Colombia|Cuba', 'Argentina|Chile|Brasil',
        'Perú|Colombia|Chile', 'Estados Unidos|Canadá|Australia', 'Japón|China|Corea', 'India|Tailandia',
        'Egipto|Marruecos|Sudáfrica', 'Rusia|Canadá', 'Grecia|Turquía|Italia', 'Tailandia|Vietnam|Filipinas|Indonesia',
    ],
    profesiones: [
        'Médico|Enfermero|Dentista|Veterinario|Farmacéutico', 'Abogado|Periodista|Escritor', 'Ingeniero|Arquitecto',
        'Profesor|Escritor', 'Chef|Farmacéutico', 'Policía|Bombero', 'Piloto|Astronauta', 'Programador|Diseñador',
        'Fotógrafo|Diseñador|Periodista', 'Actor|Cantante|Bailarín|Músico', 'Pintor|Escultor',
        'Electricista|Plomero|Carpintero|Mecánico',
    ],
    lugares: [
        'Hospital|Farmacia', 'Escuela|Biblioteca', 'Supermercado|Farmacia', 'Aeropuerto|Estación de tren',
        'Museo|Biblioteca|Teatro', 'Cine|Teatro|Circo', 'Estadio|Gimnasio', 'Parque|Zoo', 'Playa|Montaña',
        'Restaurante|Cafetería|Bar', 'Hotel|Spa', 'Banco|Casino', 'Iglesia|Cementerio', 'Discoteca|Bar|Casino',
        'Gasolinera|Supermercado', 'Prisión|Hospital',
    ],
    videojuegos: [
        'Minecraft|Roblox|Animal Crossing', 'Fortnite|Call of Duty|Halo', 'GTA|Red Dead Redemption|Cyberpunk',
        'FIFA|Mario Bros', 'Mario Bros|Sonic|Pac-Man', 'Zelda|Elden Ring|Dark Souls', 'Pokémon|Animal Crossing',
        'Tetris|Pac-Man', 'Among Us|Fortnite', 'League of Legends|World of Warcraft|Diablo',
        'Valorant|Counter-Strike|Overwatch', 'God of War|Assassins Creed', 'The Last of Us|Resident Evil',
    ],
    musica: [
        'Rock|Metal|Punk|Indie', 'Pop|Indie', 'K-Pop|Electrónica', 'Reggaetón|Trap|Reggae',
        'Salsa|Merengue|Bachata|Cumbia', 'Hip Hop|Rap|Trap', 'Jazz|Blues|Soul', 'Clásica|Ópera',
        'Electrónica|Techno|House', 'Country|Folk', 'Soul|Gospel', 'Flamenco|Tango',
    ],
    objetos: [
        'Teléfono|Computadora|Televisor', 'Refrigerador|Aire acondicionado', 'Microondas|Tostadora',
        'Lavadora|Secadora', 'Aspiradora|Plancha', 'Licuadora|Cafetera', 'Ventilador|Aire acondicionado|Calefactor',
        'Lámpara|Espejo|Reloj', 'Silla|Mesa|Sofá', 'Cama|Sofá', 'Almohada|Cobija|Toalla', 'Paraguas|Mochila',
        'Maleta|Mochila|Cartera',
    ],
    superheroes: [
        'Superman|Shazam|Capitán América', 'Batman|Black Panther', 'Spider-Man|Ant-Man|Deadpool',
        'Iron Man|Visión|Cyclops', 'Thor|Loki|Storm', 'Hulk|Wolverine', 'Wonder Woman|Black Widow',
        'Aquaman|Flash|Green Lantern', 'Doctor Strange|Scarlet Witch', 'Hawkeye|Black Widow',
        'Jean Grey|Professor X|Scarlet Witch', 'Magneto|Thanos|Loki',
    ],
    ropa: [
        'Camisa|Camiseta', 'Pantalón|Jeans|Shorts', 'Vestido|Falda', 'Chaqueta|Abrigo|Suéter', 'Corbata|Bufanda',
        'Guantes|Calcetines', 'Gorra|Sombrero', 'Zapatos|Botas|Tenis', 'Sandalias|Tacones', 'Calcetines|Medias',
        'Pijama|Bata', 'Traje de baño|Bikini', 'Cinturón|Corbata', 'Bolso|Mochila',
    ],
    biblia: [
        'Moisés|Abraham|Noé', 'David|Sansón|Daniel', 'Adán|Eva|Abel', 'María|Eva', 'Jesús|Juan el Bautista|Lázaro',
        'José|Daniel', 'Pedro|Pablo|Judas', 'Jonás|Noé', 'Goliat|Sansón', 'Caín|Abel|Judas',
    ],
    costeno: [
        'Sancocho|Mojarra', 'Suero|Bollo', 'Arepa de huevo|Carimañola|Patacón', 'Chicharrón|Butifarra',
        'Champeta|Vallenato|Picó', 'Mototaxi|Carnaval', 'Carnaval|Picó',
    ],
};

export const normalizeText = (text: string): string =>
    text.normalize('NFD').replace(/[\u{300}-\u{36f}]/gu, '').toLowerCase().trim();

const pickOne = <T,>(items: T[]): T => items[Math.floor(Math.random() * items.length)];

// La palabra del infiltrado nunca puede contener la secreta: si la viera
// escrita, sabria que es el infiltrado y conoceria la respuesta.
const isSafePair = (candidate: string | undefined, secret: string): candidate is string => {
    if (!candidate) return false;
    const a = normalizeText(candidate);
    const b = normalizeText(secret);
    return a.length > 0 && !a.includes(b) && !b.includes(a);
};

export const pickUndercoverWord = (theme: Theme, entry: WordEntry): string => {
    if (isSafePair(entry.undercoverPair, entry.word)) return entry.undercoverPair;

    const secret = normalizeText(entry.word);
    const relatives = (FAMILIES[theme.id] || [])
        .map(family => family.split('|'))
        .filter(family => family.some(word => normalizeText(word) === secret))
        .flat()
        .filter(word => isSafePair(word, entry.word));
    if (relatives.length > 0) return pickOne(relatives);

    const others = theme.words.map(w => w.word).filter(word => isSafePair(word, entry.word));
    if (others.length > 0) return pickOne(others);

    return isSafePair(entry.hint, entry.word) ? entry.hint : 'Algo parecido';
};
