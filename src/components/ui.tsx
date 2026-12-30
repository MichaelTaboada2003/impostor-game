import React from 'react';
import {
    Image,
    StyleProp,
    StyleSheet,
    Text,
    TextProps,
    TextStyle,
    TouchableOpacity,
    View,
    ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons, MaterialCommunityIcons } from './icons';
import { fonts, palette } from '../styles/theme';

type IconName = React.ComponentProps<typeof Ionicons>['name'];

interface TProps extends TextProps {
    kind?: keyof typeof fonts;
    size?: number;
    color?: string;
    center?: boolean;
    style?: StyleProp<TextStyle>;
}

export const T: React.FC<TProps> = ({
    kind = 'bold',
    size = 16,
    color = palette.navy,
    center,
    style,
    ...rest
}) => (
    <Text
        maxFontSizeMultiplier={1.25}
        {...rest}
        style={[{ fontFamily: fonts[kind], fontSize: size, color }, center && styles.center, style]}
    />
);

// Pantalla roja. El margen inferior seguro lo pone cada una porque Inicio termina
// en papel y las demas en rojo.
export const Screen: React.FC<{ children: React.ReactNode }> = ({ children }) => {
    const insets = useSafeAreaInsets();
    return <View style={[styles.screen, { paddingBottom: insets.bottom }]}>{children}</View>;
};

interface ButtonProps {
    label: string;
    onPress: () => void;
    tone?: 'navy' | 'paper' | 'red' | 'soft';
    disabled?: boolean;
    onPaper?: boolean;
    small?: boolean;
    style?: StyleProp<ViewStyle>;
}

const TONES = {
    navy: [palette.navy, palette.paper],
    paper: [palette.paper, palette.navy],
    red: [palette.red, palette.paper],
    soft: [palette.soft, palette.navy],
};

export const Button: React.FC<ButtonProps> = ({
    label,
    onPress,
    tone = 'navy',
    disabled = false,
    onPaper = false,
    small = false,
    style,
}) => {
    const [background, ink] = disabled
        ? onPaper
            ? [palette.soft, palette.muted]
            : [palette.redDark, palette.paper]
        : TONES[tone];
    return (
        <TouchableOpacity
            onPress={onPress}
            disabled={disabled}
            activeOpacity={0.85}
            accessibilityRole="button"
            accessibilityState={{ disabled }}
            style={[styles.button, small && styles.buttonSmall, { backgroundColor: background }, style]}
        >
            <T
                kind={small ? 'bold' : 'display'}
                size={small ? 15 : 19}
                color={ink}
                center
                numberOfLines={small ? 2 : 1}
                adjustsFontSizeToFit={!small}
                minimumFontScale={0.7}
            >
                {label}
            </T>
        </TouchableOpacity>
    );
};

export const LinkButton: React.FC<{ label: string; onPress: () => void; color?: string }> = ({
    label,
    onPress,
    color = palette.paper,
}) => (
    <TouchableOpacity onPress={onPress} accessibilityRole="button" style={styles.link} activeOpacity={0.7}>
        <T color={color} center>{label}</T>
    </TouchableOpacity>
);

interface IconButtonProps {
    icon: IconName;
    label: string;
    onPress: () => void;
    background?: string;
    color?: string;
    size?: number;
    disabled?: boolean;
}

export const IconButton: React.FC<IconButtonProps> = ({
    icon,
    label,
    onPress,
    background = palette.navy,
    color = palette.paper,
    size = 48,
    disabled = false,
}) => (
    <TouchableOpacity
        onPress={onPress}
        disabled={disabled}
        activeOpacity={0.75}
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityState={{ disabled }}
        style={[styles.iconButton, { width: size, height: size, backgroundColor: background }, disabled && styles.faded]}
    >
        <Ionicons name={icon} size={size * 0.48} color={color} />
    </TouchableOpacity>
);

interface TopBarProps {
    label: string;
    icon?: IconName;
    onPress: () => void;
    children?: React.ReactNode;
}

export const TopBar: React.FC<TopBarProps> = ({ label, icon = 'chevron-back', onPress, children }) => (
    <View style={styles.topBar}>
        <TouchableOpacity onPress={onPress} accessibilityRole="button" style={styles.back} activeOpacity={0.7}>
            <Ionicons name={icon} size={24} color={palette.paper} />
            <T color={palette.paper}>{label}</T>
        </TouchableOpacity>
        <View style={styles.topBarRight}>{children}</View>
    </View>
);

const MASKS = [
    require('../../assets/cards/mask1.png'),
    require('../../assets/cards/mask2.png'),
    require('../../assets/cards/mask3.png'),
    require('../../assets/cards/mask4.png'),
    require('../../assets/cards/mask5.png'),
    require('../../assets/cards/mask6.png'),
    require('../../assets/cards/mask7.png'),
    require('../../assets/cards/mask8.png'),
];

// Ocho caretas en dos tintas: con 16 jugadores no se repite ninguna.
const inkFor = (index: number): string =>
    (index + Math.floor(index / MASKS.length)) % 2 === 0 ? palette.red : palette.navy;

export const Mask: React.FC<{ index: number; size: number; tint?: string }> = ({ index, size, tint }) => (
    <Image
        source={MASKS[index % MASKS.length]}
        style={{ width: size, height: size, tintColor: tint ?? inkFor(index) }}
        resizeMode="contain"
        accessible={false}
        fadeDuration={0}
    />
);

// "Jugador 3" se marca con un 3: con la inicial, todos serian una J.
export const cornerFor = (name: string, index: number): string => {
    const clean = name.trim();
    const numbered = clean.match(/^Jugador (\d+)$/);
    if (numbered) return numbered[1];
    return clean ? Array.from(clean)[0].toUpperCase() : String(index + 1);
};

interface CardProps {
    corner?: string;
    cornerSize?: number;
    style?: StyleProp<ViewStyle>;
    children?: React.ReactNode;
}

export const Card: React.FC<CardProps> = ({ corner, cornerSize = 26, style, children }) => (
    <View style={[styles.card, style]}>
        {corner ? (
            <>
                <T kind="display" size={cornerSize} style={styles.cornerTop} allowFontScaling={false}>
                    {corner}
                </T>
                <T
                    kind="display"
                    size={cornerSize}
                    style={styles.cornerBottom}
                    allowFontScaling={false}
                    accessibilityElementsHidden
                    importantForAccessibility="no"
                >
                    {corner}
                </T>
            </>
        ) : null}
        {children}
    </View>
);

export const CardBack: React.FC<{ style?: StyleProp<ViewStyle>; emblem?: number; children?: React.ReactNode }> = ({
    style,
    emblem = 0,
    children,
}) => (
    <View style={[styles.cardBack, style]}>
        <View style={styles.cardBackInner}>
            <Image
                source={require('../../assets/cards/back.png')}
                style={styles.pattern}
                resizeMode="cover"
                accessible={false}
                fadeDuration={0}
            />
            {emblem > 0 ? (
                <View style={[styles.emblem, { width: emblem, height: emblem, borderRadius: emblem / 2 }]}>
                    <MaterialCommunityIcons name="incognito" size={emblem * 0.62} color={palette.navy} />
                </View>
            ) : null}
            {children}
        </View>
    </View>
);

const styles = StyleSheet.create({
    center: { textAlign: 'center' },
    screen: { flex: 1, backgroundColor: palette.red },
    button: {
        minHeight: 60,
        borderRadius: 14,
        paddingHorizontal: 16,
        paddingVertical: 10,
        alignItems: 'center',
        justifyContent: 'center',
    },
    buttonSmall: { minHeight: 48, borderRadius: 12, paddingHorizontal: 14 },
    link: { minHeight: 48, justifyContent: 'center', paddingHorizontal: 16 },
    iconButton: { borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
    faded: { opacity: 0.35 },
    topBar: {
        minHeight: 48,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 12,
    },
    back: { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 6, paddingRight: 14, marginLeft: -4 },
    topBarRight: { flexShrink: 1, flexDirection: 'row', alignItems: 'center', gap: 8 },
    card: {
        backgroundColor: palette.paper,
        borderRadius: 20,
        alignItems: 'center',
        justifyContent: 'center',
    },
    cornerTop: { position: 'absolute', left: 14, top: 8 },
    cornerBottom: { position: 'absolute', right: 14, bottom: 8, transform: [{ rotate: '180deg' }] },
    cardBack: { backgroundColor: palette.paper, borderRadius: 22, padding: 10 },
    cardBackInner: {
        flex: 1,
        borderRadius: 14,
        overflow: 'hidden',
        backgroundColor: palette.navy,
        alignItems: 'center',
        justifyContent: 'center',
    },
    pattern: { ...StyleSheet.absoluteFillObject, width: '100%', height: '100%' },
    emblem: { backgroundColor: palette.paper, alignItems: 'center', justifyContent: 'center' },
});
