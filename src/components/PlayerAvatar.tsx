import React from 'react';
import { StyleSheet, Text } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';

// Cada jugador conserva su color en toda la partida. El segundo valor es la
// tinta legible sobre ese degradado: el blanco no se lee sobre cian o verde.
const PALETTE: { gradient: [string, string]; ink: string }[] = [
    { gradient: ['#7952FF', '#9D7DFF'], ink: '#FFFFFF' },
    { gradient: ['#00B8D4', '#00F0FF'], ink: '#07080C' },
    { gradient: ['#E11D48', '#FF2A55'], ink: '#FFFFFF' },
    { gradient: ['#00B894', '#00F59B'], ink: '#07080C' },
    { gradient: ['#FF9F1C', '#FFD166'], ink: '#07080C' },
    { gradient: ['#B026D9', '#D94BF2'], ink: '#FFFFFF' },
    { gradient: ['#3D5AFE', '#6F86FF'], ink: '#FFFFFF' },
    { gradient: ['#A3E635', '#D9F99D'], ink: '#07080C' },
];

// "Jugador 3" se muestra como 3: con la inicial, todos eran una J.
const labelFor = (name: string, index: number): string => {
    const clean = name.trim();
    const numbered = clean.match(/^Jugador (\d+)$/);
    if (numbered) return numbered[1];
    return clean ? Array.from(clean)[0].toUpperCase() : String(index + 1);
};

interface PlayerAvatarProps {
    name: string;
    index: number;
    size?: number;
}

export const PlayerAvatar: React.FC<PlayerAvatarProps> = ({ name, index, size = 42 }) => {
    const { gradient, ink } = PALETTE[index % PALETTE.length];
    return (
        <LinearGradient
            colors={gradient}
            style={[styles.avatar, { width: size, height: size, borderRadius: size * 0.3 }]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
        >
            <Text style={[styles.label, { color: ink, fontSize: size * 0.4 }]} allowFontScaling={false}>
                {labelFor(name, index)}
            </Text>
        </LinearGradient>
    );
};

const styles = StyleSheet.create({
    avatar: {
        justifyContent: 'center',
        alignItems: 'center',
    },
    label: {
        fontWeight: '900',
    },
});
