import type React from 'react';
import type { MaterialCommunityIcons } from '../components/icons';

type IconName = React.ComponentProps<typeof MaterialCommunityIcons>['name'];

// Dibujo de cada baraja. Las tematicas de IA no estan aqui: usan su propio emoji.
export const THEME_ICONS: Record<string, IconName> = {
    animales: 'paw',
    comidas: 'pizza',
    deportes: 'soccer',
    peliculas: 'movie-open',
    paises: 'earth',
    profesiones: 'briefcase',
    lugares: 'map-marker',
    videojuegos: 'gamepad-variant',
    musica: 'music',
    objetos: 'lamp',
    superheroes: 'shield-star',
    ropa: 'tshirt-crew',
    biblia: 'book-cross',
    costeno: 'palm-tree',
    shalom: 'star-four-points',
};
