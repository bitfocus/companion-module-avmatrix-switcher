import type { ModuleInstance } from './main.js'
import { CompanionPresetDefinitions, CompanionButtonPresetDefinition, combineRgb } from '@companion-module/base'
import { filterByProfile } from './devices/index.js'
import { flashKeyFor } from './commandHandler.js'

// Black background: a button only turns red/green when its source matches pgm_active/pvw_active (black until state arrives)
const PGM_BG = combineRgb(0, 0, 0)
const PVW_BG = combineRgb(0, 0, 0)
const DARK = combineRgb(0, 0, 0)
const WHITE = combineRgb(255, 255, 255)

// Category names are ordered with zero-width-space prefixes (invisible, no numbers shown);
// Companion 1.x sorts categories as strings, so a longer prefix moves a group later.
const ZW = '\u200b'
const CAT_PGM = `${ZW}PGM`
const CAT_PVW = `${ZW}${ZW}PVW`
const CAT_SWITCH = `${ZW}${ZW}${ZW}Switch or Streams`
const CAT_STREAMS = `${ZW}${ZW}${ZW}Streams`
const catPip = (n: number): string => `${ZW.repeat(3 + n)}PIP${n}`
const CAT_LUMA = `${ZW.repeat(7)}LUMA KEY`
const CAT_CHROMA = `${ZW.repeat(8)}CHROMA KEY`
const CAT_DSK = `${ZW.repeat(9)}DSK KEY`
const CAT_LOGO = `${ZW.repeat(10)}LOGO KEY`
const CAT_TRANS = `${ZW.repeat(11)}TRANSITIONS`
const CAT_AUDIO = `${ZW.repeat(12)}Audio Setting`
const CAT_TBAR = `${ZW.repeat(13)}TBAR`

// Feedback styles must be provided next to the preset feedback entry (CompanionPresetFeedback.style), otherwise the button ignores them
const STYLE_RED = { bgcolor: combineRgb(204, 0, 0), color: combineRgb(255, 255, 255) }
const STYLE_GREEN = { bgcolor: combineRgb(0, 153, 0), color: combineRgb(255, 255, 255) }
const STYLE_YELLOW = { bgcolor: combineRgb(255, 200, 0), color: combineRgb(255, 255, 255) }
const STYLE_GREY = { bgcolor: combineRgb(80, 80, 80), color: combineRgb(255, 255, 255) }
const STYLE_FLASH = { bgcolor: combineRgb(204, 102, 0), color: combineRgb(255, 255, 255) }

/** Build one button preset */
function buttonPreset(
	category: string,
	name: string,
	text: string,
	actionId: string,
	actionOptions: Record<string, number | string>,
	feedback?: { feedbackId: string; options: Record<string, number>; style?: Record<string, number> },
	bgcolor: number = DARK,
	flashKey?: string,
): CompanionButtonPresetDefinition {
	const fbs: Array<{
		feedbackId: string
		options: Record<string, number | string>
		style?: Record<string, number>
	}> = []
	if (feedback) fbs.push(feedback)
	if (flashKey) {
		// A flashKey containing '|' is already a full key (exact match); bare actionId uses prefix match
		const key = flashKey.includes('|')
			? flashKey
			: flashKey === actionId
				? flashKey
				: flashKeyFor(flashKey, actionOptions)
		fbs.push({ feedbackId: 'last_action', options: { key }, style: STYLE_FLASH })
	}
	return {
		type: 'button',
		category,
		name,
		style: {
			text,
			size: 10,
			color: WHITE,
			bgcolor,
			show_topbar: false,
		},
		steps: [{ down: [{ actionId, options: actionOptions }], up: [] }],
		feedbacks: fbs,
	}
}

/**
 * Presets: menu tree (the category is the tree node)
 *   PGM/PVW : sources 1~N + PATTERN1/2 (current source -> red/green)
 *   0605: Streams : Stream1/2; TRANSITIONS : CUT/AUTO/FTB + transition controls
 *   Other products: Switch or Streams : Stream1~3 + CUT/AUTO/FTB/MUTE
 *   PIP1~3 / LUMA / CHROMA / DSK / LOGO : four status keys (KEY/ON AIR/KEY&ON AIR/OFF)
 *   TRANSITIONS : WIPE1~4 / MIX / DIP / NORMAL / INV / FLIP-FLOP
 */
export function UpdatePresets(self: ModuleInstance): void {
	const presets: CompanionPresetDefinitions = {}
	// Counts and key values follow the protocol family (0617: 6 sources / 3 PIP / 4 wipes; H4K: 4 / 1 / 3)
	const family = self.getProtocolFamilyInfo()
	const keys = family.keyMap
	// First wipe style id (the first pattern, fixed 0; wipeStyleOffset is a send offset, not a first id)
	const firstWipeStyle = family.wipeStyles?.[0]?.id ?? 0
	// L3: preset defaults must follow the active protocol (H4K PIP/key sources are 0-based)
	const isH4K = family.id === 'avm-h4k'
	const defaultPipSource = family.pipSources?.find((s) => s.label === 'IN1')?.id ?? family.pipSources?.[0]?.id ?? 0

	// ===== PGM group (current source -> red) =====
	keys.pgm.forEach((_, i) => {
		const label = `PGM${i + 1}`
		presets[`pgm_${label.toLowerCase()}`] = buttonPreset(
			CAT_PGM,
			label,
			label,
			'set_source',
			// M2: device-independent key id, resolved against the active protocol when pressed
			{ source: `pgm${i + 1}` },
			{ feedbackId: 'pgm_active', options: { source: i + 1 }, style: STYLE_RED },
			PGM_BG,
		)
	})
	keys.pgmPattern.forEach((_, i) => {
		const label = `PGM_PATTERN${i + 1}`
		const displayLabel = `PATTERN${i + 1}`
		const disp = i === 0 ? 0xf0 : 0xf1
		presets[`pgm_${label.toLowerCase()}`] = buttonPreset(
			CAT_PGM,
			displayLabel,
			displayLabel,
			'set_source',
			{ source: `pgm_pattern${i + 1}` },
			{ feedbackId: 'pgm_active', options: { source: disp }, style: STYLE_RED },
			PGM_BG,
		)
	})

	// ===== PVW group (current source -> green) =====
	keys.pvw.forEach((_, i) => {
		const label = `PVW${i + 1}`
		presets[`pvw_${label.toLowerCase()}`] = buttonPreset(
			CAT_PVW,
			label,
			label,
			'set_source',
			{ source: `pvw${i + 1}` },
			{ feedbackId: 'pvw_active', options: { source: i + 1 }, style: STYLE_GREEN },
			PVW_BG,
		)
	})
	keys.pvwPattern.forEach((_, i) => {
		const label = `PVW_PATTERN${i + 1}`
		const displayLabel = `PATTERN${i + 1}`
		const disp = i === 0 ? 0xf0 : 0xf1
		presets[`pvw_${label.toLowerCase()}`] = buttonPreset(
			CAT_PVW,
			displayLabel,
			displayLabel,
			'set_source',
			{ source: `pvw_pattern${i + 1}` },
			{ feedbackId: 'pvw_active', options: { source: disp }, style: STYLE_GREEN },
			PVW_BG,
		)
	})

	// ===== Switch / Streams group =====
	// 0605 splits Stream 1/2 into Streams and CUT/AUTO/FTB into TRANSITIONS.
	// Every other product keeps the original Switch or Streams group and MUTE button.
	const is0605 = family.syncReports !== undefined
	const switchButtons: Array<{
		id: string
		label: string
		actionId: string
		value: string
		fbId?: string
		fbOpts?: Record<string, number>
		fbStyle?: Record<string, number>
	}> = [
		{
			id: 'stream1',
			label: 'Stream 1',
			actionId: 'switch_stream',
			value: 'stream1',
			fbId: 'stream_active',
			fbOpts: { stream: 1 },
			fbStyle: STYLE_YELLOW,
		},
		{
			id: 'stream2',
			label: 'Stream 2',
			actionId: 'switch_stream',
			value: 'stream2',
			fbId: 'stream_active',
			fbOpts: { stream: 2 },
			fbStyle: STYLE_YELLOW,
		},
		{
			id: 'stream3',
			label: 'Stream 3',
			actionId: 'switch_stream',
			value: 'stream3',
			fbId: 'stream_active',
			fbOpts: { stream: 3 },
			fbStyle: STYLE_YELLOW,
		},
		{ id: 'cut', label: 'CUT', actionId: 'switch_transition', value: 'cut' },
		{
			id: 'auto',
			label: 'AUTO',
			actionId: 'switch_transition',
			value: 'auto',
			fbId: 'auto_active',
			fbOpts: {},
			fbStyle: STYLE_RED,
		},
		{
			id: 'ftb',
			label: 'FTB',
			actionId: 'switch_transition',
			value: 'ftb',
			fbId: 'ftb_active',
			fbOpts: {},
			fbStyle: STYLE_RED,
		},
		{
			id: 'mute',
			label: 'MUTE',
			actionId: 'switch_transition',
			value: 'mute',
			fbId: 'mute_active',
			fbOpts: {},
			fbStyle: STYLE_RED,
		},
	]
	for (const b of switchButtons) {
		if (is0605 && (b.id === 'mute' || b.id === 'stream3')) continue
		const category = is0605 ? (b.actionId === 'switch_stream' ? CAT_STREAMS : CAT_TRANS) : CAT_SWITCH
		// Use the same option-aware key formula as the action wrapper so Stream 1/2 never share a flash feedback.
		const flashKey = is0605 ? flashKeyFor(b.actionId, { value: b.value }) : b.actionId
		presets[`switch_${b.id}`] = buttonPreset(
			category,
			b.label,
			b.label,
			b.actionId,
			{ value: b.value },
			b.fbId ? { feedbackId: b.fbId, options: b.fbOpts ?? {}, style: b.fbStyle ?? STYLE_RED } : undefined,
			DARK,
			flashKey,
		)
	}

	// ===== Status keys =====
	// 0605 PIP layers use PVW / PGM (0x0020 Key_status); other families keep KEY / ON AIR / ...
	const statusGroup = (category: string, tag: string, actionId: string, prefix: string, fbId: string): void => {
		const rows: Array<[string, string, number, Record<string, number>]> =
			family.syncReports && tag.startsWith('PIP')
				? [
						[`${prefix}_pvw`, 'PVW', 1, STYLE_GREEN],
						[`${prefix}_pgm`, 'PGM', 2, STYLE_RED],
					]
				: [
						[`${prefix}_key`, 'KEY', 1, STYLE_GREEN],
						[`${prefix}_onair`, 'ON AIR', 2, STYLE_RED],
						[`${prefix}_keyonair`, 'KEY&ON AIR', 3, STYLE_GREEN],
						[`${prefix}_off`, 'OFF', 0, STYLE_GREY],
					]
		for (const [id, label, status, style] of rows) {
			presets[id] = buttonPreset(
				category,
				`${tag} ${label}`,
				`[${tag}]\n——\n${label}`,
				actionId,
				{ status },
				{ feedbackId: fbId, options: { status }, style },
			)
		}
	}

	// PIP1 / PIP2 / PIP3 (status keys + Adjust; 0605 uses separate single-function buttons)
	statusGroup(catPip(1), 'PIP1', 'pip1_status', 'pip1', 'pip1_status_active')
	if (family.syncReports) {
		// PVW&PGM: sends Key_status=3 to enable both buses simultaneously
		presets['pip1_pvwpgm'] = buttonPreset(
			catPip(1),
			'PIP1 PVW&PGM',
			'[PIP1]\n——\nPVW&PGM',
			'pip1_status',
			{ status: 3 },
			{ feedbackId: 'pip1_status_active', options: { status: 3 }, style: STYLE_RED },
		)
		presets['pip1_source'] = buttonPreset(
			catPip(1),
			'PIP1 SOURCE',
			'[PIP1]\n——\nSOURCE',
			'pip1_source',
			{ value: defaultPipSource },
			undefined,
			undefined,
			'pip1_source',
		)
		presets['pip1_size'] = buttonPreset(
			catPip(1),
			'PIP1 SIZE',
			'[PIP1]\n——\nSIZE',
			'pip1_size',
			{ value: 0 },
			undefined,
			undefined,
			'pip1_size',
		)
		presets['pip1_posx'] = buttonPreset(
			catPip(1),
			'PIP1 POSX',
			'[PIP1]\n——\nPOSX',
			'pip1_posx',
			{ value: 50 },
			undefined,
			undefined,
			'pip1_posx',
		)
		presets['pip1_posy'] = buttonPreset(
			catPip(1),
			'PIP1 POSY',
			'[PIP1]\n——\nPOSY',
			'pip1_posy',
			{ value: 50 },
			undefined,
			undefined,
			'pip1_posy',
		)
		presets['pip1_shortcut'] = buttonPreset(
			catPip(1),
			'PIP1 SHORTCUT',
			'[PIP1]\n——\nSHORTCUT',
			'pip1_shortcut',
			{ value: 0 },
			undefined,
			undefined,
			'pip1_shortcut',
		)
	} else {
		presets['pip1_adjust'] = buttonPreset(catPip(1), 'PIP1 Adjust', '[PIP1]\n——\nADJUST', 'pip1_adjust', {
			source: defaultPipSource,
			size: 100,
			posx: 50,
			posy: 50,
		})
	}
	statusGroup(catPip(2), 'PIP2', 'pip2_status', 'pip2', 'pip2_status_active')
	if (family.syncReports) {
		presets['pip2_pvwpgm'] = buttonPreset(
			catPip(2),
			'PIP2 PVW&PGM',
			'[PIP2]\n——\nPVW&PGM',
			'pip2_status',
			{ status: 3 },
			{ feedbackId: 'pip2_status_active', options: { status: 3 }, style: STYLE_RED },
		)
		presets['pip2_source'] = buttonPreset(
			catPip(2),
			'PIP2 SOURCE',
			'[PIP2]\n——\nSOURCE',
			'pip2_source',
			{ value: defaultPipSource },
			undefined,
			undefined,
			'pip2_source',
		)
		presets['pip2_size'] = buttonPreset(
			catPip(2),
			'PIP2 SIZE',
			'[PIP2]\n——\nSIZE',
			'pip2_size',
			{ value: 0 },
			undefined,
			undefined,
			'pip2_size',
		)
		presets['pip2_posx'] = buttonPreset(
			catPip(2),
			'PIP2 POSX',
			'[PIP2]\n——\nPOSX',
			'pip2_posx',
			{ value: 50 },
			undefined,
			undefined,
			'pip2_posx',
		)
		presets['pip2_posy'] = buttonPreset(
			catPip(2),
			'PIP2 POSY',
			'[PIP2]\n——\nPOSY',
			'pip2_posy',
			{ value: 50 },
			undefined,
			undefined,
			'pip2_posy',
		)
		presets['pip2_shortcut'] = buttonPreset(
			catPip(2),
			'PIP2 SHORTCUT',
			'[PIP2]\n——\nSHORTCUT',
			'pip2_shortcut',
			{ value: 0 },
			undefined,
			undefined,
			'pip2_shortcut',
		)
	} else {
		presets['pip2_adjust'] = buttonPreset(catPip(2), 'PIP2 Adjust', '[PIP2]\n——\nADJUST', 'pip2_adjust', {
			source: defaultPipSource,
			size: 100,
			posx: 50,
			posy: 50,
		})
	}
	statusGroup(catPip(3), 'PIP3', 'pip3_status', 'pip3', 'pip3_status_active')
	presets['pip3_adjust'] = buttonPreset(catPip(3), 'PIP3 Adjust', '[PIP3]\n——\nADJUST', 'pip3_adjust', {
		source: defaultPipSource,
		size: 100,
		posx: 50,
		posy: 50,
	})

	// ===== POP (0605 only: status + source1/source2 + shortcut) =====
	if (family.syncReports) {
		const CAT_POP = 'POP'
		presets['pop_pvw'] = buttonPreset(
			CAT_POP,
			'POP PVW',
			'[POP]\n——\nPVW',
			'pop_status',
			{ status: 1 },
			{ feedbackId: 'pop_status_active', options: { status: 1 }, style: STYLE_GREEN },
		)
		presets['pop_pgm'] = buttonPreset(
			CAT_POP,
			'POP PGM',
			'[POP]\n——\nPGM',
			'pop_status',
			{ status: 2 },
			{ feedbackId: 'pop_status_active', options: { status: 2 }, style: STYLE_RED },
		)
		presets['pop_pvwpgm'] = buttonPreset(
			CAT_POP,
			'POP PVW&PGM',
			'[POP]\n——\nPVW&PGM',
			'pop_status',
			{ status: 3 },
			{ feedbackId: 'pop_status_active', options: { status: 3 }, style: STYLE_RED },
		)
		presets['pop_source1'] = buttonPreset(
			CAT_POP,
			'POP SOURCE 1',
			'[POP]\n——\nSOURCE 1',
			'pop_source1',
			{ value: defaultPipSource },
			undefined,
			undefined,
			'pop_source1',
		)
		presets['pop_source2'] = buttonPreset(
			CAT_POP,
			'POP SOURCE 2',
			'[POP]\n——\nSOURCE 2',
			'pop_source2',
			{ value: defaultPipSource },
			undefined,
			undefined,
			'pop_source2',
		)
	}

	// LUMA / CHROMA / DSK / LOGO (four status keys; each also gets an Adjust button)
	statusGroup(CAT_LUMA, 'LUMA', 'luma_status', 'luma', 'luma_status_active')
	presets['luma_adjust'] = buttonPreset(CAT_LUMA, 'LUMA Adjust', '[LUMA]\n——\nADJUST', 'luma_adjust', {
		size: 100,
		posx: 50,
		posy: 50,
		// L3: H4K Clip is a dropdown (Off/On/Curve); 0617 uses a 0-100 slider
		clip: isH4K ? 0 : 50,
		...(isH4K ? {} : { gain: 50 }),
	})
	if (family.syncReports) {
		// 0605 Chroma: PVW / PGM / PVW&PGM status buttons + individual property buttons
		presets['chroma_pvw'] = buttonPreset(
			CAT_CHROMA,
			'CHROMA PVW',
			'[CHROMA]\n——\nPVW',
			'chroma_status',
			{ status: 1 },
			{ feedbackId: 'chroma_status_active', options: { status: 1 }, style: STYLE_GREEN },
		)
		presets['chroma_pgm'] = buttonPreset(
			CAT_CHROMA,
			'CHROMA PGM',
			'[CHROMA]\n——\nPGM',
			'chroma_status',
			{ status: 2 },
			{ feedbackId: 'chroma_status_active', options: { status: 2 }, style: STYLE_RED },
		)
		const chromaButtons: Array<{ id: string; label: string; action: string; opts: Record<string, number> }> = [
			{ id: 'source', label: 'SOURCE', action: 'chroma_source_0605', opts: { value: defaultPipSource } },
			{ id: 'similarity', label: 'SIMILARITY', action: 'chroma_similarity_0605', opts: { value: 50 } },
			{ id: 'smooth', label: 'SMOOTH', action: 'chroma_smooth_0605', opts: { value: 0 } },
			{ id: 'spill', label: 'SPILL', action: 'chroma_spill_0605', opts: { value: 0 } },
			{ id: 'opacity', label: 'OPACITY', action: 'chroma_opacity_0605', opts: { value: 128 } },
			{ id: 'brightness', label: 'BRIGHTNESS', action: 'chroma_brightness_0605', opts: { value: 50 } },
			{ id: 'contrast', label: 'CONTRAST', action: 'chroma_contrast_0605', opts: { value: 50 } },
			{ id: 'saturation', label: 'SATURATION', action: 'chroma_saturation_0605', opts: { value: 50 } },
			{ id: 'mask_enable', label: 'MASK ENABLE', action: 'chroma_mask_enable_0605', opts: { value: 0 } },
			{ id: 'mask_top', label: 'MASK TOP', action: 'chroma_maskTop_0605', opts: { value: 0 } },
			{ id: 'mask_left', label: 'MASK LEFT', action: 'chroma_maskLeft_0605', opts: { value: 0 } },
			{ id: 'mask_right', label: 'MASK RIGHT', action: 'chroma_maskRight_0605', opts: { value: 100 } },
			{ id: 'mask_bottom', label: 'MASK BOTTOM', action: 'chroma_maskBottom_0605', opts: { value: 100 } },
		]
		for (const b of chromaButtons) {
			presets[`chroma_${b.id}`] = buttonPreset(
				CAT_CHROMA,
				`CHROMA ${b.label}`,
				`[CHROMA]\n——\n${b.label}`,
				b.action,
				b.opts,
				undefined,
				undefined,
				b.action,
			)
		}
	} else {
		statusGroup(CAT_CHROMA, 'CHROMA', 'chroma_status', 'chroma', 'chroma_status_active')
		presets['chroma_adjust'] = buttonPreset(CAT_CHROMA, 'CHROMA Adjust', '[CHROMA]\n——\nADJUST', 'chroma_adjust', {
			size: 100,
			posx: 50,
			posy: 50,
			similarity: 50,
			smooth: 0,
			spill: 0,
			opacity: 100,
			brightness: 50,
			contrast: 50,
			saturation: 50,
		})
	}
	if (family.syncReports) {
		// 0605 DSK: PVW / PGM status buttons + individual property buttons
		presets['dsk_pvw'] = buttonPreset(
			CAT_DSK,
			'DSK PVW',
			'[DSK]\n——\nPVW',
			'dsk_status',
			{ status: 1 },
			{ feedbackId: 'dsk_status_active', options: { status: 1 }, style: STYLE_GREEN },
		)
		presets['dsk_pgm'] = buttonPreset(
			CAT_DSK,
			'DSK PGM',
			'[DSK]\n——\nPGM',
			'dsk_status',
			{ status: 2 },
			{ feedbackId: 'dsk_status_active', options: { status: 2 }, style: STYLE_RED },
		)
		const dskButtons: Array<{ id: string; label: string; action: string; opts: Record<string, number> }> = [
			{ id: 'fill_source', label: 'FILL SOURCE', action: 'dsk_fill_source_0605', opts: { value: defaultPipSource } },
			{ id: 'key_source', label: 'KEY SOURCE', action: 'dsk_key_source_0605', opts: { value: defaultPipSource } },
			{ id: 'clip', label: 'CLIP', action: 'dsk_clip_0605', opts: { value: 50 } },
			{ id: 'gain', label: 'GAIN', action: 'dsk_gain_0605', opts: { value: 50 } },
			{ id: 'invert', label: 'INVERT KEY', action: 'dsk_invert_0605', opts: { value: 0 } },
			{ id: 'mask_enable', label: 'MASK ENABLE', action: 'dsk_mask_enable_0605', opts: { value: 0 } },
			{ id: 'mask_top', label: 'MASK TOP', action: 'dsk_maskTop_0605', opts: { value: 0 } },
			{ id: 'mask_left', label: 'MASK LEFT', action: 'dsk_maskLeft_0605', opts: { value: 0 } },
			{ id: 'mask_right', label: 'MASK RIGHT', action: 'dsk_maskRight_0605', opts: { value: 100 } },
			{ id: 'mask_bottom', label: 'MASK BOTTOM', action: 'dsk_maskBottom_0605', opts: { value: 100 } },
		]
		for (const b of dskButtons) {
			presets[`dsk_${b.id}`] = buttonPreset(
				CAT_DSK,
				`DSK ${b.label}`,
				`[DSK]\n——\n${b.label}`,
				b.action,
				b.opts,
				undefined,
				undefined,
				b.action,
			)
		}
	} else {
		statusGroup(CAT_DSK, 'DSK', 'dsk_status', 'dsk', 'dsk_status_active')
		presets['dsk_adjust'] = buttonPreset(CAT_DSK, 'DSK Adjust', '[DSK]\n——\nADJUST', 'dsk_adjust', {
			clip: 50,
			gain: 50,
		})
	}
	if (family.syncReports) {
		// 0605 LOGO: PVW / PGM status buttons + individual property buttons
		presets['logo_pvw'] = buttonPreset(
			CAT_LOGO,
			'LOGO PVW',
			'[LOGO]\n——\nPVW',
			'logo_status',
			{ status: 1 },
			{ feedbackId: 'logo_status_active', options: { status: 1 }, style: STYLE_GREEN },
		)
		presets['logo_pgm'] = buttonPreset(
			CAT_LOGO,
			'LOGO PGM',
			'[LOGO]\n——\nPGM',
			'logo_status',
			{ status: 2 },
			{ feedbackId: 'logo_status_active', options: { status: 2 }, style: STYLE_RED },
		)
		const logoButtons: Array<{ id: string; label: string; action: string; opts: Record<string, number> }> = [
			{ id: 'posx', label: 'POSITION X', action: 'logo_posx_0605', opts: { value: 50 } },
			{ id: 'posy', label: 'POSITION Y', action: 'logo_posy_0605', opts: { value: 50 } },
			{ id: 'size', label: 'SIZE', action: 'logo_size_0605', opts: { value: 10 } },
			{ id: 'opacity', label: 'OPACITY', action: 'logo_opacity_0605', opts: { value: 100 } },
		]
		for (const b of logoButtons) {
			presets[`logo_${b.id}`] = buttonPreset(
				CAT_LOGO,
				`LOGO ${b.label}`,
				`[LOGO]\n——\n${b.label}`,
				b.action,
				b.opts,
				undefined,
				undefined,
				b.action,
			)
		}
	} else {
		statusGroup(CAT_LOGO, 'LOGO', 'logo_status', 'logo', 'logo_status_active')
		presets['logo_adjust'] = buttonPreset(CAT_LOGO, 'LOGO Adjust', '[LOGO]\n——\nADJUST', 'logo_adjust', {
			posx: 50,
			posy: 50,
			size: 10,
			opacity: 100,
		})
	}

	// ===== TRANSITIONS group (WIPE1~4 / MIX / DIP / NORMAL / INV / FLIP-FLOP) =====
	const transButtons: Array<{
		id: string
		text: string
		name: string
		actionId: string
		opts: Record<string, number | string>
		fbId?: string
		fbOpts?: Record<string, number>
		flashKey?: string
	}> = [
		{
			id: 'trans_wipe1',
			text: '[TRANS]\n——\nWIPE1',
			name: 'TRANS WIPE1',
			actionId: 'trans_wipe1',
			opts: { style: firstWipeStyle },
			fbId: 'wipe_active',
			fbOpts: { mode: 1 },
		},
		{
			id: 'trans_wipe2',
			text: '[TRANS]\n——\nWIPE2',
			name: 'TRANS WIPE2',
			actionId: 'trans_wipe2',
			opts: { style: firstWipeStyle },
			fbId: 'wipe_active',
			fbOpts: { mode: 2 },
		},
		{
			id: 'trans_wipe3',
			text: '[TRANS]\n——\nWIPE3',
			name: 'TRANS WIPE3',
			actionId: 'trans_wipe3',
			opts: { style: firstWipeStyle },
			fbId: 'wipe_active',
			fbOpts: { mode: 3 },
		},
		{
			id: 'trans_wipe4',
			text: '[TRANS]\n——\nWIPE4',
			name: 'TRANS WIPE4',
			actionId: 'trans_wipe4',
			opts: { style: firstWipeStyle },
			fbId: 'wipe_active',
			fbOpts: { mode: 4 },
		},
		{
			id: 'trans_mix',
			text: '[TRANS]\n——\nMIX',
			name: 'TRANS MIX',
			actionId: 'trans_effect',
			opts: { value: 'mix' },
			fbId: 'wipe_active',
			fbOpts: { mode: 5 },
		},
		{
			id: 'trans_dip',
			text: '[TRANS]\n——\nDIP',
			name: 'TRANS DIP',
			actionId: 'trans_effect',
			opts: { value: 'dip' },
			fbId: 'wipe_active',
			fbOpts: { mode: 6 },
		},
		{
			id: 'trans_freeze',
			text: '[TRANS]\n——\nFREEZE',
			name: 'TRANS FREEZE',
			actionId: 'trans_effect',
			opts: { value: 'freeze' },
			fbId: 'freeze_active',
			fbOpts: {},
		},
		{
			id: 'trans_normal',
			text: '[TRANS]\n——\nNORMAL',
			name: 'TRANS NORMAL',
			actionId: 'trans_direction',
			opts: { value: 0 },
		},
		{
			id: 'trans_inv',
			text: '[TRANS]\n——\nINV',
			name: 'TRANS INV',
			actionId: 'trans_direction',
			opts: { value: 1 },
		},
		{
			id: 'trans_flipflop',
			text: '[TRANS]\n——\nFLIP-FLOP',
			name: 'TRANS FLIP-FLOP',
			actionId: 'trans_direction',
			opts: { value: 2 },
		},
	]
	// 0605: MIX via 0x0015=2, single wipe, direction buttons Normal / Reverse / Flip-Flop, DIP as RGB
	const effectiveTransButtons = family.syncReports
		? transButtons
				.filter((b) => b.id !== 'trans_wipe2' && b.id !== 'trans_wipe3' && b.id !== 'trans_wipe4')
				.map((b) => {
					if (b.id === 'trans_mix') {
						return {
							...b,
							actionId: 'trans_effect_0605',
							opts: { value: 2 },
							fbId: undefined,
							fbOpts: undefined,
							flashKey: 'trans_effect_0605',
						}
					}
					if (b.id === 'trans_dip') {
						return {
							...b,
							actionId: 'trans_dip_color_0605',
							opts: { r: 0, g: 0, b: 0 },
							fbId: undefined,
							fbOpts: undefined,
							flashKey: 'trans_dip_color_0605',
						}
					}
					if (b.actionId === 'trans_direction') {
						const full = `trans_direction|value=${b.opts.value}`
						return b.id === 'trans_inv'
							? { ...b, id: 'trans_reverse', text: '[TRANS]\n——\nREVERSE', name: 'TRANS REVERSE', flashKey: full }
							: { ...b, flashKey: full }
					}
					return b
				})
		: transButtons
	for (const b of effectiveTransButtons) {
		presets[b.id] = buttonPreset(
			CAT_TRANS,
			b.name,
			b.text,
			b.actionId,
			b.opts,
			b.fbId
				? { feedbackId: b.fbId, options: b.fbOpts ?? {}, style: b.fbId === 'freeze_active' ? STYLE_RED : STYLE_GREEN }
				: undefined,
			DARK,
			b.flashKey ?? b.actionId,
		)
	}

	// ===== Audio Setting group (one button per function) =====
	// Simple keys / toggles / sliders without a channel
	const audioSimple: Array<{ id: string; text: string; name: string; actionId: string; opts: Record<string, number> }> =
		[
			{
				id: 'audio_all_afv',
				text: '[AFV]\nAll AFV',
				name: 'Audio All AFV',
				actionId: 'audio_all_afv',
				opts: { value: 0 },
			},
			{ id: 'audio_reset', text: '[AUDIO]\nRESET', name: 'Audio Reset', actionId: 'audio_reset', opts: {} },
			{
				id: 'audio_master_en',
				text: '[PGM OUT]\nENABLE',
				name: 'PGM OUT Enable',
				actionId: 'audio_master_en',
				opts: { value: 1 },
			},
			{
				id: 'audio_master_vol',
				text: '[PGM OUT]\nVOLUME',
				name: 'PGM OUT Volume',
				actionId: 'audio_master_vol',
				opts: { value: 50 },
			},
			{
				id: 'audio_ear_en',
				text: '[EAR]\nENABLE',
				name: 'Earphone Enable',
				actionId: 'audio_ear_en',
				opts: { value: 1 },
			},
			{
				id: 'audio_ear_vol',
				text: '[EAR]\nVOLUME',
				name: 'Earphone Volume',
				actionId: 'audio_ear_vol',
				opts: { value: 50 },
			},
			{
				id: 'audio_ear_src',
				text: '[EAR]\nSOURCE',
				name: 'Earphone Source',
				actionId: 'audio_ear_src',
				opts: { value: 0 },
			},
			{
				id: 'audio_line_en',
				text: '[LINE IN]\nENABLE',
				name: 'Line In Enable',
				actionId: 'audio_line_en',
				opts: { value: 1 },
			},
			{
				id: 'audio_line_vol',
				text: '[LINE IN]\nVOLUME',
				name: 'Line In Volume',
				actionId: 'audio_line_vol',
				opts: { value: 50 },
			},
			{
				id: 'audio_line_delay',
				text: '[LINE IN]\nDELAY',
				name: 'Line In Delay',
				actionId: 'audio_line_delay',
				opts: { value: 0 },
			},
			{ id: 'audio_xlr_en', text: '[XLR]\nENABLE', name: 'XLR Enable', actionId: 'audio_xlr_en', opts: { value: 1 } },
			{
				id: 'audio_xlr_vol',
				text: '[XLR]\nVOLUME',
				name: 'XLR Volume',
				actionId: 'audio_xlr_vol',
				opts: { value: 50 },
			},
			{
				id: 'audio_xlr_delay',
				text: '[XLR]\nDELAY',
				name: 'XLR Delay',
				actionId: 'audio_xlr_delay',
				opts: { value: 0 },
			},
			{
				id: 'audio_mic_xlr_mode',
				text: '[MIC/XLR]\nMODE',
				name: 'MIC/XLR Mode',
				actionId: 'audio_mic_xlr_mode',
				opts: { value: 0 },
			},
		]
	for (const b of audioSimple) {
		// H4K has no Audio Reset: do not create the preset button
		if (b.actionId === 'audio_reset' && family.hideAudioResetAction) continue
		presets[b.id] = buttonPreset(CAT_AUDIO, b.name, b.text, b.actionId, b.opts, undefined, DARK, b.actionId)
	}

	// IN1~N x (ENABLE / VOLUME / AFV / DELAY), N follows the protocol family (0617=6 / H4K=4)
	for (let n = 1; n <= family.inputCount; n++) {
		presets[`audio_in${n}_en`] = buttonPreset(
			CAT_AUDIO,
			`IN${n} Enable`,
			`[IN${n}]\nENABLE`,
			'audio_in_en',
			{ channel: n, value: 1 },
			undefined,
			DARK,
			'audio_in_en',
		)
		presets[`audio_in${n}_vol`] = buttonPreset(
			CAT_AUDIO,
			`IN${n} Volume`,
			`[IN${n}]\nVOLUME`,
			'audio_in_vol',
			{ channel: n, value: 50 },
			undefined,
			DARK,
			'audio_in_vol',
		)
		presets[`audio_in${n}_afv`] = buttonPreset(
			CAT_AUDIO,
			`IN${n} AFV`,
			`[IN${n}]\nAFV`,
			'audio_in_afv',
			{ channel: n, value: 0 },
			undefined,
			DARK,
			'audio_in_afv',
		)
		presets[`audio_in${n}_delay`] = buttonPreset(
			CAT_AUDIO,
			`IN${n} Delay`,
			`[IN${n}]\nDELAY`,
			'audio_in_delay',
			{ channel: n, value: 0 },
			undefined,
			DARK,
			'audio_in_delay',
		)
	}

	// MIC1~2 × (ENABLE / GUITAR / PRE-GAIN / VOLUME / DELAY)
	for (const n of [1, 2]) {
		presets[`audio_mic${n}_en`] = buttonPreset(
			CAT_AUDIO,
			`MIC${n} Enable`,
			`[MIC${n}]\nENABLE`,
			'audio_mic_en',
			{ channel: n, value: 1 },
			undefined,
			DARK,
			'audio_mic_en',
		)
		presets[`audio_mic${n}_guitar`] = buttonPreset(
			CAT_AUDIO,
			`MIC${n} Guitar`,
			`[MIC${n}]\nGUITAR`,
			'audio_mic_guitar',
			{ channel: n, value: 0 },
			undefined,
			DARK,
			'audio_mic_guitar',
		)
		presets[`audio_mic${n}_pregain`] = buttonPreset(
			CAT_AUDIO,
			`MIC${n} Pre-Gain`,
			`[MIC${n}]\nPRE-GAIN`,
			'audio_mic_pregain',
			{ channel: n, value: 0 },
			undefined,
			DARK,
			'audio_mic_pregain',
		)
		presets[`audio_mic${n}_vol`] = buttonPreset(
			CAT_AUDIO,
			`MIC${n} Volume`,
			`[MIC${n}]\nVOLUME`,
			'audio_mic_vol',
			{ channel: n, value: 50 },
			undefined,
			DARK,
			'audio_mic_vol',
		)
		presets[`audio_mic${n}_delay`] = buttonPreset(
			CAT_AUDIO,
			`MIC${n} Delay`,
			`[MIC${n}]\nDELAY`,
			'audio_mic_delay',
			{ channel: n, value: 0 },
			undefined,
			DARK,
			'audio_mic_delay',
		)
	}

	// ===== AUDIO Setting group (0605: per-channel independent buttons) =====
	if (family.syncReports) {
		const CAT_AUDIO_SET = 'AUDIO Setting'
		const audioChans: Array<{ key: string; label: string; afv: boolean; line?: boolean; src?: boolean }> = [
			{ key: 'master', label: 'MASTER', afv: false },
			{ key: 'mic1', label: 'MIC1', afv: false },
			{ key: 'mic2', label: 'MIC2', afv: false },
			{ key: 'sdi1', label: 'SDI1', afv: true },
			{ key: 'sdi2', label: 'SDI2', afv: true },
			{ key: 'sdi3', label: 'SDI3', afv: true },
			{ key: 'sdi4', label: 'SDI4', afv: true },
			{ key: 'hdmi5', label: 'HDMI5', afv: true },
			{ key: 'hdmi6', label: 'HDMI6', afv: true },
			{ key: 'ear', label: 'EAR', afv: false },
		]
		const audioSetButtons: Array<{
			id: string
			label: string
			action: string
			opts: Record<string, number>
			flashKey?: string
		}> = []
		for (const c of audioChans) {
			audioSetButtons.push({
				id: `${c.key}_vol`,
				label: `${c.label} VOLUME`,
				action: `audio_${c.key}_vol_0605`,
				opts: { value: 0 },
			})
			audioSetButtons.push({
				id: `${c.key}_en`,
				label: `${c.label} ENABLE`,
				action: `audio_${c.key}_en_0605`,
				opts: { value: 1 },
			})
			if (c.afv)
				audioSetButtons.push({
					id: `${c.key}_afv`,
					label: `${c.label} AFV`,
					action: `audio_${c.key}_afv_0605`,
					opts: { value: 0 },
				})
			if (c.line) {
				audioSetButtons.push({
					id: `${c.key}_mic`,
					label: `${c.label} MIC`,
					action: `audio_${c.key}_line_0605`,
					opts: { value: 0 },
					flashKey: `audio_${c.key}_line_0605|value=0`,
				})
				audioSetButtons.push({
					id: `${c.key}_line`,
					label: `${c.label} LINE`,
					action: `audio_${c.key}_line_0605`,
					opts: { value: 1 },
					flashKey: `audio_${c.key}_line_0605|value=1`,
				})
			}
			if (c.src)
				audioSetButtons.push({
					id: `${c.key}_src`,
					label: `${c.label} SOURCE`,
					action: `audio_${c.key}_src_0605`,
					opts: { value: 0 },
				})
		}
		audioSetButtons.push({ id: 'all_afv', label: 'ALL AFV', action: 'audio_all_afv_0605', opts: { afv: 0 } })
		audioSetButtons.push({ id: 'delay', label: 'DELAY', action: 'audio_delay_0605', opts: { value: 0 } })
		for (const b of audioSetButtons) {
			presets[`audio_set_${b.id}`] = buttonPreset(
				CAT_AUDIO_SET,
				`AUDIO ${b.label}`,
				`[AUDIO]\n——\n${b.label}`,
				b.action,
				b.opts,
				undefined,
				undefined,
				b.flashKey ?? b.action,
			)
		}
	}

	// ===== TBAR group (+ / -) ===== (0605 has no T-Bar)
	if (!family.syncReports) {
		presets['tbar_up'] = buttonPreset(
			CAT_TBAR,
			'T-Bar +',
			'+',
			'tbar_move',
			{ direction: 1, step: 10 },
			undefined,
			DARK,
			'tbar_move',
		)
		presets['tbar_down'] = buttonPreset(
			CAT_TBAR,
			'T-Bar -',
			'-',
			'tbar_move',
			{ direction: 0, step: 10 },
			undefined,
			DARK,
			'tbar_move',
		)
		// Shows the current value only (no action); the text is bound to the tbar_value variable
		presets['tbar_display'] = {
			type: 'button',
			category: CAT_TBAR,
			name: 'T-Bar Value',
			style: {
				text: '$(self:tbar_value)',
				size: '14',
				color: WHITE,
				bgcolor: DARK,
				show_topbar: false,
			},
			steps: [{ down: [], up: [] }],
			feedbacks: [],
		}
	}

	// Drop presets that reference an action not registered for this product (e.g. H4K has no Stream / XLR / PIP2 / PIP3)
	const actionIds = self.getRegisteredActionIds()
	const available: CompanionPresetDefinitions = {}
	for (const [id, preset] of Object.entries(presets)) {
		if (!preset) continue
		if (!('steps' in preset) || !preset.steps) {
			available[id] = preset
			continue
		}
		const usedActionIds = (
			preset.steps as Array<{ down?: Array<{ actionId: string }>; up?: Array<{ actionId: string }> }>
		)
			.flatMap((step) => [...(step.down ?? []), ...(step.up ?? [])])
			.map((action) => action.actionId)
		if (usedActionIds.every((actionId) => actionIds.has(actionId))) available[id] = preset
	}

	// Filter presets by the current product profile (unsupported buttons disappear with their category)
	self.setPresetDefinitions(filterByProfile(available, self.getDeviceProfile()))
}
