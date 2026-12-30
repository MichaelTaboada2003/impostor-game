import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, BackHandler, Platform } from 'react-native';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';

// Boton o gesto Atras de Android. Sin esto cerraba la app a mitad de partida.
export const useAndroidBack = (onBack: () => void) => {
    const handler = useRef(onBack);
    handler.current = onBack;

    useEffect(() => {
        if (Platform.OS !== 'android') return;
        const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
            handler.current();
            return true;
        });
        return () => subscription.remove();
    }, []);
};

const KEEP_AWAKE_TAG = 'partida';

// Evita que la pantalla se apague mientras el grupo debate sin tocar el telefono.
export const useKeepAwakeWhile = (active: boolean) => {
    useEffect(() => {
        if (!active) return;
        activateKeepAwakeAsync(KEEP_AWAKE_TAG).catch(() => {});
        return () => {
            deactivateKeepAwake(KEEP_AWAKE_TAG).catch(() => {});
        };
    }, [active]);
};

// Ajuste del sistema "Quitar animaciones".
export const useReducedMotion = (): boolean => {
    const [reduced, setReduced] = useState(false);

    useEffect(() => {
        let mounted = true;
        AccessibilityInfo.isReduceMotionEnabled()
            .then(value => mounted && setReduced(value))
            .catch(() => {});
        const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduced);
        return () => {
            mounted = false;
            subscription?.remove();
        };
    }, []);

    return reduced;
};
