import React from 'react';
import { KeyboardAvoidingView, Modal, Platform, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { IconButton, T } from './ui';
import { palette } from '../styles/theme';

interface SheetProps {
    visible: boolean;
    title: string;
    subtitle: string;
    onClose: () => void;
    children: React.ReactNode;
}

// Hoja de papel que sube desde abajo: grupos guardados y comodin de IA.
export const Sheet: React.FC<SheetProps> = ({ visible, title, subtitle, onClose, children }) => {
    const insets = useSafeAreaInsets();
    return (
        <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
            <KeyboardAvoidingView style={styles.overlay} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
                <View style={[styles.sheet, { paddingBottom: 20 + insets.bottom }]} accessibilityViewIsModal>
                    <View style={styles.header}>
                        <View style={styles.titles}>
                            <T kind="display" size={26} accessibilityRole="header">{title}</T>
                            <T kind="medium" size={15} color={palette.muted}>{subtitle}</T>
                        </View>
                        <IconButton icon="close" label="Cerrar" onPress={onClose} background={palette.soft} color={palette.navy} />
                    </View>
                    {children}
                </View>
            </KeyboardAvoidingView>
        </Modal>
    );
};

const styles = StyleSheet.create({
    overlay: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(20, 33, 61, 0.78)' },
    sheet: {
        height: '88%',
        backgroundColor: palette.paper,
        borderTopLeftRadius: 26,
        borderTopRightRadius: 26,
        paddingHorizontal: 20,
        paddingTop: 20,
    },
    header: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, marginBottom: 18 },
    titles: { flex: 1, gap: 4 },
});
