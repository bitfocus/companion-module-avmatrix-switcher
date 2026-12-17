import { CCP_0605_PROTOCOL_COMMANDS, H4K_PROTOCOL_COMMANDS, PROTOCOL_COMMANDS } from '../features.js'
import type {
	KeyMap,
	ProtocolFamily,
	ProtocolFamilyId,
	StateReportSpec,
	SyncReportSegment,
	SyncReportSpec,
} from './types.js'

/** 0617 0x0110: PGM/PVW/WIPE/SPEED/FTB/Freeze(6B) + T_Bar_val(2B) + b_bar_pos(2B) = 10B */
const CCP_0617_STATE_REPORT: StateReportSpec = {
	size: 10,
	pgm: 0,
	pvw: 1,
	wipeMode: 2,
	speedMode: 3,
	ftb: 4,
	freeze: 5,
	tBarValue: { offset: 6, size: 2 },
	bBarPos: { offset: 8, size: 2 },
}

/** H4K 0x0110: PGM/PVW/WIPE/SPEED/FTB/Freeze(6B) + T_Bar_Pos(1B) + T_Bar_Val(2B) = 9B */
const H4K_STATE_REPORT: StateReportSpec = {
	size: 9,
	pgm: 0,
	pvw: 1,
	wipeMode: 2,
	speedMode: 3,
	ftb: 4,
	freeze: 5,
	tBarPos: { offset: 6, size: 1 },
	tBarValue: { offset: 7, size: 2 },
}

/** 0617 key sources: 0=BLACK, 1~6=IN1~6, 7=Color Bar */
const CCP_0617_KEY_SOURCES = [
	{ id: 0, label: 'BLACK' },
	{ id: 1, label: 'IN1' },
	{ id: 2, label: 'IN2' },
	{ id: 3, label: 'IN3' },
	{ id: 4, label: 'IN4' },
	{ id: 5, label: 'IN5' },
	{ id: 6, label: 'IN6' },
	{ id: 7, label: 'Color Bar' },
]

/** 0617 PIP sources: 0=BLACK, 1~6=IN1~6, 7=Color Bar, 8/9=Color1/2, 10/11=PAT1/2 */
const CCP_0617_PIP_SOURCES = [
	...CCP_0617_KEY_SOURCES,
	{ id: 8, label: 'Color 1' },
	{ id: 9, label: 'Color 2' },
	{ id: 10, label: 'PAT1' },
	{ id: 11, label: 'PAT2' },
]

/** H4K key sources: 0=IN1, 1=IN2, 2=IN3, 3=IN4 (see protocol doc 3.1.6~3.1.9) */
const H4K_KEY_SOURCES = [
	{ id: 0, label: 'IN1' },
	{ id: 1, label: 'IN2' },
	{ id: 2, label: 'IN3' },
	{ id: 3, label: 'IN4' },
]

/** H4K PIP sources: 0=IN1, 1=IN2, 2=IN3, 3=IN4 (see protocol doc 3.1.8) */
const H4K_PIP_SOURCES = [...H4K_KEY_SOURCES]

/** 0617 wipe styles: 0~10 */
const CCP_0617_WIPE_STYLES = Array.from({ length: 11 }, (_, n) => ({ id: n, label: `Wipe Style ${n}` }))

/** H4K wipe styles: 0~27 (28 patterns measured on the device, in 3.1.4 KEY_PATTERN_* order) */
const H4K_WIPE_NAMES = [
	'FULL_RECT_H',
	'FULL_RECT_V',
	'FULL_RECT_MID_H',
	'FULL_RECT_MID_V',
	'CORNER_RECT_TL',
	'CORNER_RECT_TR',
	'CORNER_RECT_BR',
	'CORNER_RECT_BL',
	'CORNER_RECT_T',
	'CORNER_RECT_B',
	'CORNER_RECT_L',
	'CORNER_RECT_R',
	'BOX',
	'CROSS',
	'CORNER_DIAG_TL',
	'CORNER_DIAG_TR',
	'CORNER_DIAG_BR',
	'CORNER_DIAG_BL',
	'CORNER_TRI_T',
	'CORNER_TRI_B',
	'CORNER_TRI_L',
	'CORNER_TRI_R',
	'DUAL_DIAG_TLBR',
	'DUAL_DIAG_TRBL',
	'DUAL_TRI_H',
	'DUAL_TRI_V',
	'X',
	'DIAMOND',
]
// Dropdown ids match the protocol (0~27, sent value = id, no offset); the id is prefixed to the label for verification
const H4K_WIPE_STYLES = H4K_WIPE_NAMES.map((label, n) => ({ id: n, label: `${n}: ${label}` }))

/** 0617 / PSV0617 (SHARK S6 PLUS) key value table */
const CCP_0617_KEY_MAP: KeyMap = {
	pgm: [1, 2, 3, 4, 5, 6],
	pvw: [9, 10, 11, 12, 13, 14],
	pgmPattern: [7, 8],
	pvwPattern: [15, 16],
	cut: 17,
	auto: 18,
	ftb: 19,
	mute: 20,
	speed1: 21,
	speed2: 22,
	stream: [24, 25, 26],
	wipe: [27, 28, 29, 30],
	mix: 31,
	dip: 32,
	flipFlop: 32,
	freeze: 33,
	chroma: 0,
	chromaOnAir: 0,
	luma: 0,
	lumaOnAir: 0,
	pip: 0,
	pipOnAir: 0,
	dsk: 0,
	dskOnAir: 0,
	logo: 0,
	logoOnAir: 0,
	fKeys: [34, 35, 36, 37, 38, 39],
}

/** SHARK H4K key value table (see protocol doc 3.1.3) */
const H4K_KEY_MAP: KeyMap = {
	pgm: [1, 2, 3, 4],
	pvw: [7, 8, 9, 10],
	pgmPattern: [5, 6],
	pvwPattern: [11, 12],
	cut: 13,
	auto: 14,
	ftb: 15,
	mute: 16,
	speed1: 17,
	speed2: 18,
	stream: [], // H4K has no Stream keys/commands
	wipe: [29, 30, 31],
	mix: 32,
	dip: 33, // Doc: 33=INV, used here as the DIP/reverse key
	flipFlop: 34,
	freeze: 35,
	chroma: 19,
	chromaOnAir: 20,
	luma: 21,
	lumaOnAir: 22,
	pip: 23,
	pipOnAir: 24,
	dsk: 25,
	dskOnAir: 26,
	logo: 27,
	logoOnAir: 28,
	fKeys: [36, 37, 38, 39],
}

/**
 * VS0605E (SHARK S6) key table.
 *
 * 0605 has no key-index table: 0x0011 carries Key_type directly
 * (1=Auto 2=Cut 3=FTB 4=Putter 5=Mute 6=RES 7=REC 8=STREAM).
 * Everything that is a dedicated command on 0605 is marked 0 / [] here, and
 * buildKeyPressKeyParamData rejects Key_type outside 1~8, so those keys can never be sent.
 * Stream 1~3 use dedicated 0x0052 platform commands, not the generic Key_type=8 STREAM key.
 *
 * pgm/pvw hold SOURCE numbers (1~4=IN1~4, F0/F1=Pattern) for the dedicated
 * 0x0012 / 0x0013 commands, not key-press values.
 */
const CCP_0605_KEY_MAP: KeyMap = {
	pgm: [1, 2, 3, 4, 5, 6],
	pvw: [1, 2, 3, 4, 5, 6],
	pgmPattern: [],
	pvwPattern: [],
	cut: 2,
	auto: 1,
	ftb: 3,
	mute: 5,
	speed1: 0, // dedicated command 0x0010 (Speed_sel/Speed_val)
	speed2: 0,
	stream: [], // dedicated 0x0052 Stream_sel + Stream_onoff
	wipe: [], // dedicated commands 0x0015 (effect) / 0x0016 (style)
	mix: 0, // 0x0015 Effect=2
	dip: 0, // 0x0015 Effect=4
	flipFlop: 0, // 0x0016 Direction=2
	freeze: 0, // dedicated command 0x0014
	chroma: 0, // layer switching uses 0x0020 Key_type
	chromaOnAir: 0,
	luma: 0,
	lumaOnAir: 0,
	pip: 0,
	pipOnAir: 0,
	dsk: 0,
	dskOnAir: 0,
	logo: 0,
	logoOnAir: 0,
	fKeys: [],
}

/** 0605 PGM/PVW sources: 1~6=IN1~6, no pattern */
const CCP_0605_KEY_SOURCES = [
	{ id: 1, label: 'IN1' },
	{ id: 2, label: 'IN2' },
	{ id: 3, label: 'IN3' },
	{ id: 4, label: 'IN4' },
	{ id: 5, label: 'IN5' },
	{ id: 6, label: 'IN6' },
]

/** 0605 PIP/POP sources: 0=BLACK, 1=COLORBAR, 2~5=SDI1~4, 6~7=HDMI5~6 (real device feedback) */
const CCP_0605_PIP_SOURCES = [
	{ id: 0, label: 'SDI 1' },
	{ id: 1, label: 'SDI 2' },
	{ id: 2, label: 'SDI 3' },
	{ id: 3, label: 'SDI 4' },
	{ id: 4, label: 'HDMI 5' },
	{ id: 5, label: 'HDMI 6' },
	{ id: 6, label: 'COLORBAR' },
	{ id: 7, label: 'BLACK' },
]

/**
 * 0605 wipe styles (0x0016 Wipe_Style, 1 byte).
 * Range 0~10 confirmed by the original protocol doc: 3.1.8 lists 0=wipe_style1,
 * 1=wipe_style2, ... and the 0x00F0 sync report defines wipe_style as 0-10.
 * Sent value = dropdown id (no offset).
 */
const CCP_0605_WIPE_STYLES = Array.from({ length: 11 }, (_, n) => ({ id: n, label: `Wipe Style ${n + 1}` }))

/**
 * 0605 aggregated sync reports (doc 3.2.1~3.2.11, 0x00F0~0x00FA).
 *
 * One sync command carries several modules back to back. Each segment reuses the
 * getFields of its command so the wire layout is declared exactly once, and the total
 * size is summed automatically (no hand-written length that could drift).
 *
 * A segment with an empty key is skipped: the 48-byte UMD string block (0x00F4) and the
 * 50-byte version block (0x00F8) cannot be read as numbers, because applyGetReport shifts
 * bytes into a 32-bit value.
 */
const seg0605 = (key: string): SyncReportSegment => {
	const cmd = CCP_0605_PROTOCOL_COMMANDS[key]
	return { key, fields: cmd.getFields ?? cmd.fields }
}
const skip0605 = (name: string, size: number): SyncReportSegment => ({ key: '', fields: [{ name, size }] })
const sync0605 = (segments: SyncReportSegment[]): SyncReportSpec => ({
	size: segments.reduce((total, s) => total + s.fields.reduce((n, f) => n + f.size, 0), 0),
	segments,
})

const CCP_0605_SYNC_REPORTS: Record<number, SyncReportSpec> = {
	// 3.2.1 Transitions: wipe_style, wipe_softness, wipe_dir, dip_r/g/b, speed = 7B
	0x00f0: sync0605([seg0605('wipe'), seg0605('dipColor'), seg0605('speed')]),
	// 3.2.2 PIP/POP: board(3) + pip1(6) + pip2(6) + pop(4) = 19B
	0x00f1: sync0605([seg0605('pipBorder'), seg0605('pip1'), seg0605('pip2'), seg0605('pop')]),
	// 3.2.3 Chroma = 20B
	0x00f2: sync0605([seg0605('chroma')]),
	// 3.2.4 DSK/Logo: tie(1) + dsk(11) + logo(6) = 18B
	0x00f3: sync0605([seg0605('tie'), seg0605('dsk'), seg0605('logo')]),
	// 3.2.5 Multiview: layout(1) + meter(11) + input_info(1) + umd(1) + opacity(1) + 8x6B strings = 63B
	0x00f4: sync0605([
		seg0605('layout'),
		seg0605('audioMeter'),
		seg0605('inputInfo'),
		seg0605('umdSwitch'),
		seg0605('mvOpacity'),
		skip0605('UmdStrings', 48),
	]),
	// 3.2.6 Output: aux_soc(1) + mode/format/colour(6) + ftb(2) = 9B
	0x00f5: sync0605([seg0605('portSelect'), seg0605('outputFormat'), seg0605('ftb')]),
	// 3.2.7 Encode: video(7) + audio(3) = 10B
	0x00f6: sync0605([seg0605('videoEncode'), seg0605('audioEncode')]),
	// 3.2.8 Stream/Record: stream(5) + record(4) = 9B
	0x00f7: sync0605([seg0605('stream'), seg0605('record')]),
	// 3.2.9 System: language+fan(2) + 5x10B versions + time(7) + network(13) = 72B
	0x00f8: sync0605([seg0605('system'), skip0605('Versions', 50), seg0605('time'), seg0605('network')]),
	// 3.2.10 Audio full snapshot = 32B
	0x00f9: sync0605([seg0605('audio')]),
	// 3.2.11 Key snapshot: KEY_PGM, KEY_PVW, FTB, STILL, Record = 5B
	0x00fa: sync0605([seg0605('keyState')]),
}

/**
 * Protocol family registry.
 * - avm-0617: PSV0617 / VS0617 (SHARK S6 PLUS), VS0405E / VS0405EH (SHARK S5 / H5)
 *   Same protocol and feature set: Param_Vaild = field index, 6 sources / 3 PIP / 4 wipes / stream
 * - avm-h4k : SHARK H4K / SHARK H4K PLUS (Dev_Type 0x06/0x07/0x08),
 *   Param_Vaild = bitmask, 4 sources / 1 PIP / 3 wipes / no stream
 * - avm-0605: VS0605E (SHARK S6) standalone protocol, based on VS0605E V1.1.1.
 *   Param_Vaild = 4-byte bitmask with the fixed full layout (same encoding as H4K),
 *   but its own command codes, key layout (0x0011), source enums and sync reports
 *   (0x00F0~0x00FA). It shares NO constant object with avm-0617.
 */
export const PROTOCOL_FAMILIES: Record<ProtocolFamilyId, ProtocolFamily> = {
	'avm-0617': {
		id: 'avm-0617',
		displayName: 'AVM CCP (SHARK S6 PLUS / S5 / H5)',
		commands: PROTOCOL_COMMANDS,
		paramValidMode: 'index',
		keyPressFormat: 'index',
		keyMap: CCP_0617_KEY_MAP,
		inputCount: 6,
		pipCount: 3,
		wipeCount: 4,
		logoCount: 8,
		hasStream: true,
		stateReport: CCP_0617_STATE_REPORT,
		tBarMax: 4095,
		keySources: CCP_0617_KEY_SOURCES,
		pipSources: CCP_0617_PIP_SOURCES,
		wipeStyles: CCP_0617_WIPE_STYLES,
	},
	'avm-h4k': {
		id: 'avm-h4k',
		displayName: 'AVM H4K (H4K / H4K PLUS)',
		commands: H4K_PROTOCOL_COMMANDS,
		paramValidMode: 'bitmask',
		keyPressFormat: 'keytype',
		keyMap: H4K_KEY_MAP,
		inputCount: 4,
		pipCount: 1,
		wipeCount: 3,
		logoCount: 2,
		hasStream: false,
		stateReport: H4K_STATE_REPORT,
		tBarMax: 4095, // T-Bar data 0~4095
		// H4K has no 0xEEEE heartbeat; 0x0001 (read version) is used as the liveness probe.
		// A scanned device carries a MAC, which would otherwise select 0xEEEE: the device never
		// answers it, drops offline after ~15 s and every key press is rejected. The probe must
		// therefore win over the MAC heartbeat on H4K too (0617 keeps the original priority).
		probeCommand: 0x0001,
		probeOverridesHeartbeat: true,
		// On H4K, 0x0001/0x0002 are version/input info, not power commands
		legacyPowerCommands: false,
		keySources: H4K_KEY_SOURCES,
		pipSources: H4K_PIP_SOURCES,
		wipeStyles: H4K_WIPE_STYLES,
		// Wipe styles: dropdown 0~27 is the device style value, 0 = first pattern (sent value = id, no offset)
		wipeStyleOffset: 0,
		mergeWipeStyleAction: true,
		// H4K has no All AFV: do not register the action/preset (the AllAfv field stays in the layout)
		hideAllAfvAction: true,
		// H4K has no global audio reset: do not register the action/preset (the Reset field stays in the layout)
		hideAudioResetAction: true,
		// T-Bar: measured from the host app SharkH4kProModel - valid=0x07, Key_type=2,
		// Key_Val = T-Bar data (0~4095), Key_Pos = gear (0 bottom / 1 middle / 2 top)
		tBarSendMode: 'both',
		// 0x0110 reports PGM/PVW/T-Bar; query every command with a get code after connecting
		queryAllOnConnect: true,
		// Handle Pack_Type=1 query replies (H4K 0x0110 only answers queries, it has no active reports)
		parseQueryReplies: true,
		stateQueryKeys: ['state', 'transition', 'luma', 'chroma', 'pip1', 'dsk', 'logo', 'audio'],
	},
	'avm-0605': {
		id: 'avm-0605',
		displayName: 'AVM CCP (SHARK S6)',
		commands: CCP_0605_PROTOCOL_COMMANDS,
		// 4-byte bitmask + fixed full field layout, identical encoding to H4K
		paramValidMode: 'bitmask',
		// 0x0011: Param_Vaild(4) + Key_type(1) + Key_param(1)
		keyPressFormat: 'keyparam',
		keyMap: CCP_0605_KEY_MAP,
		inputCount: 6,
		pipCount: 2,
		// A single Wipe command (0x0016) carries style/direction/softness; there are no Wipe1~4 channels
		wipeCount: 1,
		// 0x0032 has no Select field: one logo slot
		logoCount: 1,
		hasStream: true,
		// No 0x0110 state report: state arrives via the aggregated sync commands 0x00F0~0x00FA
		stateReport: undefined,
		// Putter (Key_type=4) takes a 0~100 percentage, not a 0~4095 raw value
		tBarMax: 100,
		// VS0605E has NO 0xEEEE heartbeat in its command set (doc 2.1 / 2.2), so the MAC
		// heartbeat is never answered and the device would be wrongly marked offline.
		// Probe with 0x00FA (Key snapshot) instead: doc 3.2.11 says it serves both host-initiated
		// reads and device reports, it is read-only, and its reply also refreshes PGM/PVW/FTB/Still.
		probeCommand: 0x00fa,
		probeOverridesHeartbeat: true,
		// 0x0001 is per-channel AUDIO on 0605, not power on; 0x0002 is undefined
		legacyPowerCommands: false,
		keySources: CCP_0605_KEY_SOURCES,
		pipSources: CCP_0605_PIP_SOURCES,
		wipeStyles: CCP_0605_WIPE_STYLES,
		wipeStyleOffset: 0,
		// Aggregated sync reports 0x00F0~0x00FA are split per module (see CCP_0605_SYNC_REPORTS)
		syncReports: CCP_0605_SYNC_REPORTS,
		// UI ids follow GET enumeration (0=SDI1..7=BLACK); SET uses 0=BLACK,1=COLORBAR,2=SDI1..7=HDMI6
		pipSourceSetMap: [2, 3, 4, 5, 6, 7, 1, 0],
		queryAllOnConnect: false,
		parseQueryReplies: false,
		// Query the key snapshot, Stream state and PIP status once after connecting, so feedbacks start in sync
		stateQueryKeys: ['keyState', 'stream', 'pip1', 'pip2', 'audio'],
	},
}

export function getProtocolFamily(id: ProtocolFamilyId): ProtocolFamily {
	return PROTOCOL_FAMILIES[id] ?? PROTOCOL_FAMILIES['avm-0617']
}
