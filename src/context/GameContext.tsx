import React, { createContext, useContext, useState, useEffect, useMemo, useRef, ReactNode } from 'react';
import { Alert } from 'react-native';
import { Player, GameState, Theme, PlayerGroup, GameMode } from '../types/game';
import { themes as defaultThemes } from '../data/themes';
import { pickUndercoverWord } from '../data/undercover';
import { storageService, UsedWords } from '../services/storageService';

export const MIN_PLAYERS = 3;
export const MAX_PLAYERS = 16;

// Tiempo consumido del debate en curso. Vive fuera de la pantalla para que ir a
// votar y volver no regale el tiempo completo otra vez.
export interface DebateClock {
    elapsedMs: number;
    extraMs: number;
}

interface GameContextType {
    gameState: GameState;
    playerNames: string[];
    customThemes: Theme[];
    allThemes: Theme[];
    savedGroups: PlayerGroup[];
    setNumberOfPlayers: (num: number) => void;
    setNumberOfImpostors: (num: number) => void;
    setAllowHints: (allow: boolean) => void;
    setGameMode: (mode: GameMode) => void;
    setRoundTimerSeconds: (seconds: number) => void;
    setPlayerName: (index: number, name: string) => void;
    setPlayerNamesList: (names: string[]) => void;
    selectTheme: (themeIdOrTheme: string | Theme, overrideCustomThemes?: Theme[]) => void;
    replayCurrentTheme: () => void;
    nextPlayer: () => void;
    setPhase: (phase: GameState['phase']) => void;
    setStarter: (playerId: number) => void;
    resetGame: () => void;
    getCurrentPlayer: () => Player | null;
    addCustomTheme: (theme: Theme) => Promise<Theme[]>;
    deleteCustomTheme: (themeId: string) => Promise<void>;

    saveCurrentGroup: (name: string) => Promise<void>;
    loadGroup: (group: PlayerGroup) => void;
    updateGroup: (group: PlayerGroup) => Promise<void>;
    deleteGroup: (groupId: string) => Promise<void>;
    submitVote: (voterId: number, targetId: number) => void;
    calculateVotingResults: () => {
        ejectedPlayer: Player | null;
        winner: 'crewmates' | 'impostors' | null;
        isGameOver: boolean;
        impostorsLeft: number;
        currentRound: number;
        maxRounds: number;
    };
    continueToNextRound: () => void;
    debateClock: React.MutableRefObject<DebateClock>;
}

// Con N jugadores los impostores nunca pueden ser mayoria: como maximo la mitad.
// Centralizado aqui porque numberOfPlayers se cambia por tres vias distintas
// (ajuste manual, cargar un grupo guardado y editar la lista de nombres) y todas
// deben respetar el limite.
export const maxImpostorsFor = (numPlayers: number): number =>
    Math.max(1, Math.floor(numPlayers / 2));

export const clampImpostors = (numImpostors: number, numPlayers: number): number =>
    Math.min(Math.max(1, numImpostors), maxImpostorsFor(numPlayers));

// Votaciones que la tripulacion tiene que fallar para perder.
const missesToLose = (numPlayers: number): number => {
    if (numPlayers <= 3) return 1;
    if (numPlayers === 4) return 2;
    if (numPlayers === 5) return 3;
    return 4;
};

// Hay que atrapar a todos los impostores y en cada votacion cae uno como mucho,
// asi que cada impostor adicional suma una ronda.
export const calculateMaxRounds = (numPlayers: number, numImpostors: number): number =>
    missesToLose(numPlayers) + numImpostors - 1;

// Siguen en la mesa: todos menos los impostores ya atrapados.
export const playersAtTable = (players: Player[]): Player[] => players.filter(p => !p.caught);

const randomIndex = (length: number): number => Math.floor(Math.random() * length);

export const defaultPlayerName = (index: number): string => `Jugador ${index + 1}`;
export const isDefaultPlayerName = (name: string): boolean => /^Jugador \d+$/.test(name.trim());

const TIMER_CHOICES = [0, 60, 120, 180, 300];

const initialGameState: GameState = {
    config: {
        numberOfPlayers: 4,
        numberOfImpostors: 1,
        themeId: '',
        allowHints: true,
        gameMode: 'classic',
        roundTimerSeconds: 120, // 2 minutos por defecto
    },
    players: [],
    secretWord: '',
    secretHint: '',
    undercoverWord: '',
    currentPlayerIndex: 0,
    starterId: 0,
    phase: 'setup',
    currentRound: 1,
    maxRounds: 2,
    ejectedPlayerId: null,
    winner: null,
    votingHistory: [],
};


const GameContext = createContext<GameContextType | undefined>(undefined);

export const GameProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
    const [gameState, setGameState] = useState<GameState>(initialGameState);

    // setGameState solo surte efecto en el siguiente render, asi que cualquier
    // lectura hecha en el mismo manejador que acaba de escribir ve datos viejos.
    // Esta ref se actualiza de forma sincrona en cada escritura, y es lo que
    // permite que la votacion cuente el ultimo voto emitido.
    const gameStateRef = useRef<GameState>(initialGameState);

    const applyGameState = (
        updater: GameState | ((prev: GameState) => GameState)
    ) => {
        const next =
            typeof updater === 'function'
                ? (updater as (prev: GameState) => GameState)(gameStateRef.current)
                : updater;
        gameStateRef.current = next;
        setGameState(next);
    };
    const [playerNames, setPlayerNames] = useState<string[]>(
        Array.from({ length: 4 }, (_, i) => defaultPlayerName(i))
    );
    const [customThemes, setCustomThemes] = useState<Theme[]>([]);
    const [savedGroups, setSavedGroups] = useState<PlayerGroup[]>([]);

    const [isHydrated, setIsHydrated] = useState(false);
    const usedWords = useRef<UsedWords>({});
    const debateClock = useRef<DebateClock>({ elapsedMs: 0, extraMs: 0 });

    // Cargar lo guardado al iniciar. Cada lectura es independiente: si una
    // falla, las demas se aprovechan igual.
    useEffect(() => {
        const loadInitialData = async () => {
            const [loadedThemes, loadedGroups, names, settings, used] = await Promise.allSettled([
                storageService.getCustomThemes(),
                storageService.getSavedGroups(),
                storageService.getRecentNames(),
                storageService.getSettings(),
                storageService.getUsedWords(),
            ]);
            if (loadedThemes.status === 'fulfilled') setCustomThemes(loadedThemes.value);
            if (loadedGroups.status === 'fulfilled') setSavedGroups(loadedGroups.value);
            if (used.status === 'fulfilled') usedWords.current = used.value;

            const savedNames = names.status === 'fulfilled' ? names.value.slice(0, MAX_PLAYERS) : [];
            const saved = settings.status === 'fulfilled' ? settings.value : {};

            const wanted = Number(saved.numberOfPlayers) || savedNames.length || 4;
            const count = Math.min(MAX_PLAYERS, Math.max(MIN_PLAYERS, wanted));
            setPlayerNames(
                Array.from(
                    { length: Math.max(count, savedNames.length) },
                    (_, i) => savedNames[i] ?? defaultPlayerName(i)
                )
            );
            applyGameState(prev => ({
                ...prev,
                config: {
                    ...prev.config,
                    numberOfPlayers: count,
                    numberOfImpostors: clampImpostors(Number(saved.numberOfImpostors) || 1, count),
                    allowHints: typeof saved.allowHints === 'boolean' ? saved.allowHints : prev.config.allowHints,
                    gameMode: saved.gameMode === 'undercover' ? 'undercover' : 'classic',
                    roundTimerSeconds: TIMER_CHOICES.includes(saved.roundTimerSeconds as number)
                        ? (saved.roundTimerSeconds as number)
                        : prev.config.roundTimerSeconds,
                },
            }));
            setIsHydrated(true);
        };
        loadInitialData();
    }, []);

    // Guardado agrupado: antes se escribia en disco con cada letra tecleada.
    const { themeId: _themeId, ...settingsToSave } = gameState.config;
    const settingsKey = JSON.stringify(settingsToSave);
    useEffect(() => {
        if (!isHydrated) return;
        const id = setTimeout(() => {
            storageService.saveRecentNames(playerNames);
            storageService.saveSettings(JSON.parse(settingsKey));
        }, 400);
        return () => clearTimeout(id);
    }, [isHydrated, playerNames, settingsKey]);

    const allThemes = useMemo(() => [...customThemes, ...defaultThemes], [customThemes]);

    const activeNames = (): string[] =>
        Array.from(
            { length: gameStateRef.current.config.numberOfPlayers },
            (_, i) => playerNames[i]?.trim() || defaultPlayerName(i)
        );

    const setNumberOfPlayers = (num: number) => {
        applyGameState(prev => ({
            ...prev,
            config: {
                ...prev.config,
                numberOfPlayers: num,
                numberOfImpostors: clampImpostors(prev.config.numberOfImpostors, num),
            },
        }));
        // Al bajar el numero no se recorta la lista: si se vuelve a subir, los
        // nombres que ya estaban escritos siguen ahi.
        setPlayerNames(prev =>
            num > prev.length
                ? Array.from({ length: num }, (_, i) => prev[i] ?? defaultPlayerName(i))
                : prev
        );
    };

    const setNumberOfImpostors = (num: number) => {
        applyGameState(prev => ({
            ...prev,
            config: {
                ...prev.config,
                numberOfImpostors: clampImpostors(num, prev.config.numberOfPlayers),
            },
        }));
    };

    const setAllowHints = (allow: boolean) => {
        applyGameState(prev => ({
            ...prev,
            config: { ...prev.config, allowHints: allow },
        }));
    };

    const setGameMode = (gameMode: GameMode) => {
        applyGameState(prev => ({
            ...prev,
            config: { ...prev.config, gameMode },
        }));
    };

    const setRoundTimerSeconds = (roundTimerSeconds: number) => {
        applyGameState(prev => ({
            ...prev,
            config: { ...prev.config, roundTimerSeconds },
        }));
    };

    const setPlayerName = (index: number, name: string) => {
        setPlayerNames(prev => {
            const newNames = [...prev];
            newNames[index] = name;
            return newNames;
        });
    };

    const setPlayerNamesList = (names: string[]) => {
        const validNames = names.map(n => n.trim()).filter(Boolean).slice(0, MAX_PLAYERS);
        if (validNames.length < MIN_PLAYERS) return;

        setPlayerNames(prev =>
            [
                ...validNames,
                ...prev.filter(n => n.trim() && !validNames.includes(n.trim()) && !isDefaultPlayerName(n)),
            ].slice(0, MAX_PLAYERS)
        );
        applyGameState(prev => ({
            ...prev,
            config: {
                ...prev.config,
                numberOfPlayers: validNames.length,
                numberOfImpostors: clampImpostors(prev.config.numberOfImpostors, validNames.length),
            },
        }));
    };

    // Sortea entre las palabras que aun no han salido en esa tematica. Cuando se
    // agotan se empieza de nuevo, evitando solo la ultima.
    const drawWord = (theme: Theme) => {
        const used = usedWords.current[theme.id] || [];
        let pool = theme.words.filter(w => !used.includes(w.word));
        let history = used;
        if (pool.length === 0) {
            const last = used[used.length - 1];
            pool = theme.words.filter(w => w.word !== last);
            if (pool.length === 0) pool = theme.words;
            history = [];
        }
        const entry = pool[Math.floor(Math.random() * pool.length)];
        usedWords.current = { ...usedWords.current, [theme.id]: [...history, entry.word] };
        storageService.saveUsedWords(usedWords.current);
        return entry;
    };

    const selectTheme = (themeIdOrTheme: string | Theme, overrideCustomThemes?: Theme[]) => {
        let themeObj: Theme | undefined;
        let themeId: string;

        if (typeof themeIdOrTheme === 'object' && themeIdOrTheme !== null) {
            themeObj = themeIdOrTheme;
            themeId = themeObj.id;
        } else {
            themeId = themeIdOrTheme;
            const all = [...defaultThemes, ...(overrideCustomThemes || customThemes)];
            themeObj = all.find(t => t.id === themeId);
        }

        if (!themeObj || !themeObj.words || themeObj.words.length === 0) {
            themeObj = defaultThemes[0];
            themeId = themeObj.id;
        }

        const entry = drawWord(themeObj);

        // Se lee de la ref y no del estado del render: selectTheme se llama a
        // menudo justo despues de ajustar la configuracion.
        const { numberOfPlayers, gameMode } = gameStateRef.current.config;
        const numberOfImpostors = clampImpostors(
            gameStateRef.current.config.numberOfImpostors,
            numberOfPlayers
        );

        // Reparto por mezcla en lugar de sortear indices hasta completar el cupo:
        // el bucle de rechazo anterior no terminaba nunca si los impostores
        // superaban a los jugadores, algo alcanzable al cargar un grupo guardado
        // mas pequeno que la partida configurada.
        const shuffledIndices = Array.from({ length: numberOfPlayers }, (_, i) => i);
        for (let i = shuffledIndices.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [shuffledIndices[i], shuffledIndices[j]] = [shuffledIndices[j], shuffledIndices[i]];
        }
        const impostorIndices = new Set(shuffledIndices.slice(0, numberOfImpostors));

        // En modo undercover, la palabra del impostor es una palabra parecida
        const undercoverWord = pickUndercoverWord(themeObj, entry);
        const names = activeNames();

        const players: Player[] = Array.from({ length: numberOfPlayers }, (_, i) => {
            const isImpostor = impostorIndices.has(i);
            let playerWord = entry.word;
            if (isImpostor) {
                playerWord = gameMode === 'undercover' ? undercoverWord : '???';
            }

            return {
                id: i,
                name: names[i],
                isImpostor,
                word: playerWord,
                hint: entry.hint,
                votesReceived: 0,
            };
        });

        const maxRounds = calculateMaxRounds(numberOfPlayers, numberOfImpostors);
        debateClock.current = { elapsedMs: 0, extraMs: 0 };

        applyGameState(prev => ({
            ...prev,
            config: { ...prev.config, themeId, numberOfImpostors },
            secretWord: entry.word,
            secretHint: entry.hint,
            undercoverWord,
            players,
            currentPlayerIndex: 0,
            starterId: randomIndex(numberOfPlayers),
            phase: 'role-distribution',
            currentRound: 1,
            maxRounds,
            ejectedPlayerId: null,
            winner: null,
            votingHistory: [],
        }));
    };



    const replayCurrentTheme = () => {
        const themeId = gameStateRef.current.config.themeId;
        if (themeId) {
            selectTheme(themeId);
        }
    };

    const nextPlayer = () => {
        applyGameState(prev => {
            const nextIndex = prev.currentPlayerIndex + 1;
            if (nextIndex >= prev.players.length) {
                return { ...prev, phase: 'playing' };
            }
            return { ...prev, currentPlayerIndex: nextIndex };
        });
    };

    const setStarter = (playerId: number) => {
        applyGameState(prev => ({ ...prev, starterId: playerId }));
    };

    const setPhase = (phase: GameState['phase']) => {
        applyGameState(prev => ({ ...prev, phase }));
    };

    const resetGame = () => {
        applyGameState(prev => ({
            ...initialGameState,
            config: {
                ...initialGameState.config,
                numberOfPlayers: prev.config.numberOfPlayers,
                numberOfImpostors: prev.config.numberOfImpostors,
                allowHints: prev.config.allowHints,
                gameMode: prev.config.gameMode,
                roundTimerSeconds: prev.config.roundTimerSeconds,
            },
        }));
    };

    const getCurrentPlayer = (): Player | null => {
        if (gameState.players.length === 0) return null;
        return gameState.players[gameState.currentPlayerIndex] || null;
    };

    // Temas Personalizados / IA
    const addCustomTheme = async (theme: Theme) => {
        let updated: Theme[];
        try {
            updated = await storageService.saveCustomTheme(theme);
        } catch (error) {
            // Sin espacio o sin permiso de escritura: la tematica se puede jugar
            // igual, solo que no sobrevivira al cerrar la app.
            console.warn('No se pudo guardar la tematica:', error);
            updated = [theme, ...customThemes.filter(t => t.id !== theme.id)];
        }
        setCustomThemes(updated);
        return updated;
    };

    const warnStorage = (error: unknown) => {
        console.warn('Fallo de almacenamiento:', error);
        Alert.alert('No se pudo guardar', 'El teléfono no permitió guardar el cambio. Inténtalo otra vez.');
    };

    const deleteCustomTheme = async (themeId: string) => {
        try {
            setCustomThemes(await storageService.deleteCustomTheme(themeId));
            const { [themeId]: _removed, ...remaining } = usedWords.current;
            usedWords.current = remaining;
            storageService.saveUsedWords(remaining);
        } catch (error) {
            warnStorage(error);
        }
    };

    // Grupos de Jugadores
    const changeGroups = async (operation: Promise<PlayerGroup[]>) => {
        try {
            setSavedGroups(await operation);
        } catch (error) {
            warnStorage(error);
        }
    };

    const saveCurrentGroup = (name: string) => changeGroups(storageService.saveGroup(name, activeNames()));
    const updateGroup = (group: PlayerGroup) => changeGroups(storageService.updateGroup(group));
    const deleteGroup = (groupId: string) => changeGroups(storageService.deleteGroup(groupId));
    const loadGroup = (group: PlayerGroup) => setPlayerNamesList(group.players);

    // Votación y Juicio
    const submitVote = (voterId: number, targetId: number) => {
        applyGameState(prev => {
            const voter = prev.players.find(p => p.id === voterId);
            const target = prev.players.find(p => p.id === targetId);
            if (!voter || !target) return prev;

            const updatedPlayers = prev.players.map(p => {
                if (p.id === voterId) {
                    return { ...p, votedForId: targetId };
                }
                return p;
            });

            // Recalcular conteo de votos
            const voteCounts: Record<number, number> = {};
            updatedPlayers.forEach(p => {
                if (p.votedForId !== undefined) {
                    voteCounts[p.votedForId] = (voteCounts[p.votedForId] || 0) + 1;
                }
            });

            const finalPlayers = updatedPlayers.map(p => ({
                ...p,
                votesReceived: voteCounts[p.id] || 0,
            }));

            const newHistoryItem = {
                voterId,
                voterName: voter.name,
                targetId,
                targetName: target.name,
            };

            const updatedHistory = (prev.votingHistory || []).filter(h => h.voterId !== voterId);
            updatedHistory.push(newHistoryItem);

            return {
                ...prev,
                players: finalPlayers,
                votingHistory: updatedHistory,
            };
        });
    };

    const calculateVotingResults = (): {
        ejectedPlayer: Player | null;
        winner: 'crewmates' | 'impostors' | null;
        isGameOver: boolean;
        impostorsLeft: number;
        currentRound: number;
        maxRounds: number;
    } => {
        // Desde la ref, no desde el estado del render: esta funcion se invoca en
        // el mismo manejador que acaba de registrar el voto del ultimo jugador,
        // que de otro modo quedaba fuera del recuento.
        const current = gameStateRef.current;

        const voteCounts: Record<number, number> = {};
        current.players.forEach(p => {
            if (p.votedForId !== undefined) {
                voteCounts[p.votedForId] = (voteCounts[p.votedForId] || 0) + 1;
            }
        });

        let highestVotes = -1;
        let ejectedPlayerId: number | null = null;
        let isTie = false;

        Object.entries(voteCounts).forEach(([playerIdStr, count]) => {
            const pid = parseInt(playerIdStr, 10);
            if (count > highestVotes) {
                highestVotes = count;
                ejectedPlayerId = pid;
                isTie = false;
            } else if (count === highestVotes) {
                isTie = true;
            }
        });

        // En caso de empate o sin votos, no se expulsa a nadie
        const finalEjectedId = isTie ? null : ejectedPlayerId;
        const ejectedPlayer = finalEjectedId !== null ? current.players.find(p => p.id === finalEjectedId) || null : null;

        const impostorsLeft = current.players.filter(
            p => p.isImpostor && !p.caught && p.id !== finalEjectedId
        ).length;
        const roundsLeft = current.maxRounds - current.currentRound;

        let winner: 'crewmates' | 'impostors' | null = null;
        if (impostorsLeft === 0) winner = 'crewmates';
        // Sin rondas para atrapar a los que faltan ya no se puede ganar: no se
        // obliga a jugar rondas perdidas.
        else if (impostorsLeft > roundsLeft) winner = 'impostors';
        const isGameOver = winner !== null;

        // La fase no cambia aqui: pasar ya a 'results' desmontaba la votacion y el
        // veredicto de la ronda final nunca llegaba a verse.
        applyGameState(prev => ({ ...prev, ejectedPlayerId: finalEjectedId, winner }));

        return {
            ejectedPlayer,
            winner,
            isGameOver,
            impostorsLeft,
            currentRound: current.currentRound,
            maxRounds: current.maxRounds,
        };
    };

    const continueToNextRound = () => {
        debateClock.current = { elapsedMs: 0, extraMs: 0 };
        const { players, ejectedPlayerId } = gameStateRef.current;
        // Se retira aqui y no al contar los votos: el veredicto aun lo muestra.
        const isCaught = (p: Player) => p.caught || (p.isImpostor && p.id === ejectedPlayerId);
        const atTable = players.filter(p => !isCaught(p));
        const starterId = atTable[randomIndex(atTable.length)].id;
        applyGameState(prev => ({
            ...prev,
            starterId,
            currentRound: prev.currentRound + 1,
            ejectedPlayerId: null,
            // Sin esto el historial arrastraba los votos de la ronda anterior
            // mientras votedForId ya se habia limpiado, dejando la votacion en
            // dos estados contradictorios.
            votingHistory: [],
            players: prev.players.map(p => ({
                ...p,
                caught: isCaught(p),
                votedForId: undefined,
                votesReceived: 0,
            })),
            phase: 'playing',
        }));
    };

    return (
        <GameContext.Provider
            value={{
                gameState,
                playerNames,
                customThemes,
                allThemes,
                savedGroups,
                setNumberOfPlayers,
                setNumberOfImpostors,
                setAllowHints,
                setGameMode,
                setRoundTimerSeconds,
                setPlayerName,
                setPlayerNamesList,
                selectTheme,
                replayCurrentTheme,
                nextPlayer,
                setPhase,
                setStarter,
                resetGame,
                getCurrentPlayer,
                addCustomTheme,
                deleteCustomTheme,
                saveCurrentGroup,
                loadGroup,
                updateGroup,
                deleteGroup,
                submitVote,
                calculateVotingResults,
                continueToNextRound,
                debateClock,
            }}
        >

            {children}
        </GameContext.Provider>
    );
};

export const useGame = () => {
    const context = useContext(GameContext);
    if (!context) {
        throw new Error('useGame must be used within a GameProvider');
    }
    return context;
};
