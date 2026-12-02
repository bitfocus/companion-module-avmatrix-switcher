import type { ModuleInstance } from './main.js'
import {
	CompanionActionDefinitions,
	CompanionInputFieldDropdown,
	CompanionInputFieldNumber,
} from '@companion-module/base'
import { isIdEnabled } from './devices/index.js'
import { flashKeyFor } from './commandHandler.js'

/** Option types used by Adjust actions (slider + dropdown) */
type AdjustOption = CompanionInputFieldNumber | CompanionInputFieldDropdown

/**
 * Whether the current protocol command has all of the given fields.
 * Example: H4K LUMA has no FillSource/Invert, so actions depending on them are not registered.
 */
function supports(self: ModuleInstance, cmdKey: string, ...fields: string[]): boolean {
	return fields.every((f) => self.hasField(cmdKey, f))
}

/** Key-source / PIP-source dropdown items of the current protocol (enumeration start differs) */
const keySourcesOf = (self: ModuleInstance) => self.getProtocolFamilyInfo().keySources
const pipSourcesOf = (self: ModuleInstance) => self.getProtocolFamilyInfo().pipSources

/** Default source value (the id of IN1) */
function defaultSourceId(sources: Array<{ id: number; label: string }>): number {
	return sources.find((s) => s.label === 'IN1')?.id ?? sources[0]?.id ?? 0
}

/**
 * Resolve a device-independent key id ("pgm1", "cut", "stream2", "pip_on_air") to the
 * key value of the active protocol.
 *
 * M2: action options store these ids instead of raw key values, so a button keeps
 * pressing the same logical key after the device profile changes.
 */
function resolveKeyId(self: ModuleInstance, id: unknown): number | undefined {
	const keys = self.getProtocolFamilyInfo().keyMap
	if (typeof id !== 'string' || id === '') return undefined
	const raw = id
	const numbered = /^(pgm_pattern|pvw_pattern|pgm|pvw|stream|wipe)_?(\d+)$/.exec(raw)
	if (numbered) {
		const index = Number(numbered[2]) - 1
		if (index < 0) return undefined
		switch (numbered[1]) {
			case 'pgm':
				return keys.pgm[index]
			case 'pvw':
				return keys.pvw[index]
			case 'pgm_pattern':
				return keys.pgmPattern[index]
			case 'pvw_pattern':
				return keys.pvwPattern[index]
			case 'stream':
				return keys.stream[index]
			case 'wipe':
				return keys.wipe[index]
		}
	}
	switch (raw) {
		case 'cut':
			return keys.cut
		case 'auto':
			return keys.auto
		case 'ftb':
			return keys.ftb
		case 'mute':
			return keys.mute
		case 'mix':
			return keys.mix
		case 'dip':
			return keys.dip
		case 'freeze':
			return keys.freeze
		case 'pip':
			return keys.pip
		case 'pip_on_air':
			return keys.pipOnAir
		case 'luma':
			return keys.luma
		case 'luma_on_air':
			return keys.lumaOnAir
		case 'chroma':
			return keys.chroma
		case 'chroma_on_air':
			return keys.chromaOnAir
		case 'dsk':
			return keys.dsk
		case 'dsk_on_air':
			return keys.dskOnAir
	}
	return undefined
}

// ==================== Shared options ====================

// Status: OFF / KEY / ON AIR / KEY&ON AIR (shared by PIP/LUMA/CHROMA/DSK/LOGO)
const STATUS_CHOICES = [
	{ id: 0, label: 'OFF' },
	{ id: 1, label: 'KEY' },
	{ id: 2, label: 'ON AIR' },
	{ id: 3, label: 'KEY&ON AIR' },
]

// ON / OFF
const ONOFF_CHOICES = [
	{ id: 1, label: 'ON' },
	{ id: 0, label: 'OFF' },
]

// Key-source / PIP-source dropdowns come from the protocol family (keySources / pipSources in devices/protocols.ts)

// CHROMA Key Color Type (0617: 0-4)
const CHROMA_KEY_TYPE_CHOICES = [
	{ id: 0, label: 'Green' },
	{ id: 1, label: 'Blue' },
	{ id: 2, label: 'Red' },
	{ id: 3, label: 'Custom' },
	{ id: 4, label: 'Fetch' },
]

// H4K Key Color Type: only RED / GREEN / BLUE (0/1/2)
const H4K_KEY_COLOR_CHOICES = [
	{ id: 0, label: 'Red' },
	{ id: 1, label: 'Green' },
	{ id: 2, label: 'Blue' },
]

// Transition Direction (0-2)
const DIRECTION_CHOICES = [
	{ id: 0, label: 'Normal' },
	{ id: 1, label: 'Invert' },
	{ id: 2, label: 'Flip-Flop' },
]

// Wipe style dropdown comes from the protocol family (0617: 0~10; H4K: 0~27, sent value = dropdown id, 0 = first pattern)

/** Build a number (slider) option */
function slider(id: string, label: string, min: number, max: number, def: number, step = 1): CompanionInputFieldNumber {
	return { type: 'number', id, label: `${label} (${min}-${max})`, min, max, default: def, range: true, step }
}

/** Build an ON/OFF dropdown option */
function onoff(id: string, label: string, def = 0) {
	return { type: 'dropdown' as const, id, label, choices: ONOFF_CHOICES, default: def }
}

// ==================== PIP1~3 ====================
/**
 * PIP1~3 (set commands 0x0033/0x0034/0x0035)
 * Fields: 0=Status, 1=Source, 2=Size, 3=PosX, 4=PosY
 */
function registerPipActions(
	self: ModuleInstance,
	actions: CompanionActionDefinitions,
	n: number,
	commandKey: string,
): void {
	const tag = `PIP${n}`
	const family = self.getProtocolFamilyInfo()
	const is0605 = !!family.syncReports
	// 0605 sets the key layer via 0x0020 (PVW/PGM); other families use the Status field (KEY / ON AIR / ...)
	const statusChoices = is0605
		? [
				{ id: 1, label: 'PVW' },
				{ id: 2, label: 'PGM' },
				{ id: 3, label: 'PVW&PGM' },
			]
		: STATUS_CHOICES
	actions[`pip${n}_status`] = {
		name: `${tag} Status`,
		description: `Set ${tag} status`,
		options: [{ type: 'dropdown', id: 'status', label: 'Status', choices: statusChoices, default: is0605 ? 1 : 0 }],
		callback: async (event) => {
			const status = Number(event.options.status)
			if (is0605) {
				// 0605: 0x0020 Key_type + Key_status (PIP1=3, PIP2=4)
				const layer = 2 + n
				if (status === 3) {
					// PVW&PGM: device doc only defines 1=PVW / 2=PGM; send both sequentially
					self.log('info', `[PIP] ${tag} PVW&PGM -> sending PVW then PGM (layer=${layer})`)
					const ok1 = await self.sendProtocolFields('keyType', { KeyType: layer, KeyStatus: 1 }, `${tag} PVW`)
					if (!ok1) self.log('warn', `[PIP] ${tag} PVW send failed`)
					await new Promise((r) => setTimeout(r, 80))
					const ok2 = await self.sendProtocolFields('keyType', { KeyType: layer, KeyStatus: 2 }, `${tag} PGM`)
					if (!ok2) self.log('warn', `[PIP] ${tag} PGM send failed`)
					self.log('info', `[PIP] ${tag} PVW&PGM done (PVW=${ok1}, PGM=${ok2})`)
				} else {
					const label = status === 2 ? 'PGM' : 'PVW'
					self.log('info', `[PIP] ${tag} ${label} (layer=${layer}, status=${status})`)
					const ok = await self.sendProtocolFields('keyType', { KeyType: layer, KeyStatus: status }, `${tag} ${label}`)
					if (!ok) self.log('warn', `[PIP] ${tag} ${label} send failed`)
				}
				// Read back 0x00F1 so the PIP status feedback follows the device
				self.schedule(() => void self.queryPipOnce(n), 300)
				return
			}
			// H4K: PIP / LUMA / CHROMA are mutually exclusive, so close the other layers first (old families return immediately)
			if (status >= 1) await self.closeOtherKeys(commandKey)
			await self.sendProtocolField(commandKey, 'Status', status, `${tag} Status`)
			if (status >= 1) self.markKeyTypeLocal(0)
		},
	}
	// Parameters (Source/Size/PosX/PosY in one action; H4K adds the Border fields)
	// 0605 Size is a 3-value enum (0=1/2, 1=1/3, 2=1/4), not a continuous slider
	const pipSizeOption: AdjustOption = is0605
		? {
				type: 'dropdown',
				id: 'size',
				label: 'Size',
				choices: [
					{ id: 0, label: '1/2' },
					{ id: 1, label: '1/3' },
					{ id: 2, label: '1/4' },
				],
				default: 0,
			}
		: slider('size', 'Size', 12, 100, 100)
	const pipAdjustOptions: AdjustOption[] = [
		{
			type: 'dropdown',
			id: 'source',
			label: 'Source',
			choices: pipSourcesOf(self),
			default: defaultSourceId(pipSourcesOf(self)),
		},
		pipSizeOption,
		slider('posx', 'PosX', 0, 100, 50),
		slider('posy', 'PosY', 0, 100, 50),
	]
	if (supports(self, commandKey, 'BorderEnable')) pipAdjustOptions.push(onoff('borderEnable', 'Border Enable'))
	if (supports(self, commandKey, 'BorderColor')) pipAdjustOptions.push(slider('borderColor', 'Border Color', 0, 100, 0))
	if (supports(self, commandKey, 'BorderWidth')) pipAdjustOptions.push(slider('borderWidth', 'Border Width', 0, 100, 0))
	actions[`pip${n}_adjust`] = {
		name: `${tag} Adjust`,
		description: `${tag} Source / Size / PosX / PosY / Border`,
		options: pipAdjustOptions,
		callback: async (event) => {
			const o = event.options
			const srcMap = self.getProtocolFamilyInfo().pipSourceSetMap
			const srcVal = srcMap ? (srcMap[Number(o.source)] ?? Number(o.source)) : Number(o.source)
			await self.sendProtocolField(commandKey, 'Source', srcVal, `${tag} Source`)
			await self.sendProtocolField(commandKey, 'Size', Number(o.size), `${tag} Size`)
			await self.sendProtocolField(commandKey, 'PosX', Number(o.posx), `${tag} PosX`)
			await self.sendProtocolField(commandKey, 'PosY', Number(o.posy), `${tag} PosY`)
			// H4K Border fields (absent on 0617, skipped automatically); legacy -1 values are treated as 0
			await self.sendProtocolField(
				commandKey,
				'BorderEnable',
				Math.max(0, Number(o.borderEnable ?? 0)),
				`${tag} Border Enable`,
			)
			await self.sendProtocolField(
				commandKey,
				'BorderColor',
				Math.max(0, Number(o.borderColor ?? 0)),
				`${tag} Border Color`,
			)
			await self.sendProtocolField(
				commandKey,
				'BorderWidth',
				Math.max(0, Number(o.borderWidth ?? 0)),
				`${tag} Border Width`,
			)
		},
	}

	if (is0605) {
		actions[`pip${n}_source`] = {
			name: `${tag} Source`,
			description: `Select ${tag} source`,
			options: [
				{
					type: 'dropdown',
					id: 'value',
					label: 'Source',
					choices: pipSourcesOf(self),
					default: defaultSourceId(pipSourcesOf(self)),
				},
			],
			callback: async (event) => {
				const srcMap = self.getProtocolFamilyInfo().pipSourceSetMap
				const v = Number(event.options.value)
				await self.sendProtocolField(commandKey, 'Source', srcMap ? (srcMap[v] ?? v) : v, `${tag} Source`)
			},
		}
		actions[`pip${n}_size`] = {
			name: `${tag} Size`,
			description: `Set ${tag} size`,
			options: [
				{
					type: 'dropdown',
					id: 'value',
					label: 'Size',
					choices: [
						{ id: 0, label: '1/2' },
						{ id: 1, label: '1/3' },
						{ id: 2, label: '1/4' },
					],
					default: 0,
				},
			],
			callback: async (event) => {
				await self.sendProtocolField(commandKey, 'Size', Number(event.options.value), `${tag} Size`)
			},
		}
		actions[`pip${n}_posx`] = {
			name: `${tag} PosX`,
			description: `Set ${tag} horizontal position`,
			options: [slider('value', 'PosX', 0, 100, 50)],
			callback: async (event) => {
				await self.sendProtocolField(commandKey, 'PosX', Number(event.options.value), `${tag} PosX`)
			},
		}
		actions[`pip${n}_posy`] = {
			name: `${tag} PosY`,
			description: `Set ${tag} vertical position`,
			options: [slider('value', 'PosY', 0, 100, 50)],
			callback: async (event) => {
				await self.sendProtocolField(commandKey, 'PosY', Number(event.options.value), `${tag} PosY`)
			},
		}
		actions[`pip${n}_shortcut`] = {
			name: `${tag} Shortcut`,
			description: `Set ${tag} shortcut (PVW / PGM / Pop-up Menu)`,
			options: [
				{
					type: 'dropdown',
					id: 'value',
					label: 'Shortcut',
					choices: [
						{ id: 0, label: 'PVW' },
						{ id: 1, label: 'PGM' },
						{ id: 2, label: 'Pop-up Menu' },
					],
					default: 0,
				},
			],
			callback: async (event) => {
				const v = Number(event.options.value)
				// Send all PIP fields together (valid=0x3F); preserve current values from report
				const report = self.getReportState(commandKey)
				const srcMap = self.getProtocolFamilyInfo().pipSourceSetMap
				const src = report[1] ?? 0
				const setSrc = srcMap ? (srcMap[src] ?? src) : src
				const size = report[2] ?? 0
				const posx = report[3] ?? 50
				const posy = report[4] ?? 50
				self.log('info', `[PIP] ${tag} Shortcut -> value=${v}`)
				const ok = await self.sendProtocolFields(
					commandKey,
					{ Source: setSrc, Size: size, PosX: posx, PosY: posy, Shortcut: v, Reset: 0 },
					`${tag} Shortcut`,
				)
				if (!ok) self.log('warn', `[PIP] ${tag} Shortcut send failed`)
			},
		}
	}
}

// ==================== LUMA ====================
/**
 * LUMA (0x0031)
 * Fields: 0=Tie,1=Status,2=FillSource,3=KeySource,4=Size,5=PosX,6=PosY,7=Clip,8=Gain,
 *         9=Invert,10=MaskEnable,11=MaskLeft,12=MaskTop,13=MaskRight,14=MaskBottom
 */
function registerLumaActions(self: ModuleInstance, actions: CompanionActionDefinitions): void {
	actions['luma_status'] = {
		name: 'LUMA Status',
		description: 'Set LUMA status',
		options: [{ type: 'dropdown', id: 'status', label: 'Status', choices: STATUS_CHOICES, default: 0 }],
		callback: async (event) => {
			const status = Number(event.options.status)
			// H4K: PIP / LUMA / CHROMA are mutually exclusive, so close the other layers first (old families return immediately)
			if (status >= 1) await self.closeOtherKeys('luma')
			await self.sendProtocolField('luma', 'Status', status, 'LUMA Status')
			if (status >= 1) self.markKeyTypeLocal(1)
		},
	}
	if (supports(self, 'luma', 'FillSource')) {
		actions['luma_fill_source'] = {
			name: 'LUMA Fill Source',
			description: 'Select the LUMA fill source',
			options: [
				{
					type: 'dropdown',
					id: 'value',
					label: 'Source',
					choices: keySourcesOf(self),
					default: defaultSourceId(keySourcesOf(self)),
				},
			],
			callback: async (event) => {
				await self.sendProtocolField('luma', 'FillSource', Number(event.options.value), 'LUMA Fill Source')
			},
		}
	}
	actions['luma_key_source'] = {
		name: 'LUMA Key Source',
		description: 'Select the LUMA key source',
		options: [
			{
				type: 'dropdown',
				id: 'value',
				label: 'Source',
				choices: keySourcesOf(self),
				default: defaultSourceId(keySourcesOf(self)),
			},
		],
		callback: async (event) => {
			await self.sendProtocolField('luma', 'KeySource', Number(event.options.value), 'LUMA Key Source')
		},
	}
	// Build option fields from the protocol fields (e.g. H4K has no Gain, but has Tolerance/Clip ranges)
	// H4K Clip / Tolerance are enums (not 0-100 values), and Mask uses 0~100%
	// Identify H4K by its key-press layout, NOT by the presence of a keyType command:
	// 0605 also has keyType (0x0020) but uses different enums and ranges.
	const isH4K = self.getProtocolFamilyInfo().keyPressFormat === 'keytype'
	const lumaAdjustOptions: AdjustOption[] = []
	if (supports(self, 'luma', 'Size')) lumaAdjustOptions.push(slider('size', 'Zoom Size', 12, 100, 100))
	if (supports(self, 'luma', 'PosX')) lumaAdjustOptions.push(slider('posx', 'Key PositionX', 0, 100, 50))
	if (supports(self, 'luma', 'PosY')) lumaAdjustOptions.push(slider('posy', 'Key PositionY', 0, 100, 50))
	if (supports(self, 'luma', 'Clip')) {
		if (isH4K) {
			lumaAdjustOptions.push({
				type: 'dropdown',
				id: 'clip',
				label: 'Clip',
				choices: [
					{ id: 0, label: 'Off' },
					{ id: 1, label: 'On' },
					{ id: 2, label: 'Curve' },
				],
				default: 0,
			})
		} else {
			lumaAdjustOptions.push(slider('clip', 'Clip', 0, 100, 50))
		}
	}
	if (supports(self, 'luma', 'Gain')) lumaAdjustOptions.push(slider('gain', 'Gain', 0, 100, 50))
	// H4K fields
	if (supports(self, 'luma', 'Tolerance')) {
		lumaAdjustOptions.push({
			type: 'dropdown',
			id: 'tolerance',
			label: 'Tolerance',
			choices: [
				{ id: 0, label: 'Default' },
				{ id: 1, label: 'Curve' },
				{ id: 2, label: 'Invert' },
				{ id: 3, label: 'Curve and Invert' },
			],
			default: 0,
		})
	}
	if (supports(self, 'luma', 'ToleranceMin')) lumaAdjustOptions.push(slider('toleranceMin', 'Tolerance Min', 0, 100, 0))
	if (supports(self, 'luma', 'ToleranceMax'))
		lumaAdjustOptions.push(slider('toleranceMax', 'Tolerance Max', 0, 100, 100))
	if (supports(self, 'luma', 'ClipMin')) lumaAdjustOptions.push(slider('clipMin', 'Clip Min', 0, 100, 0))
	if (supports(self, 'luma', 'ClipMax')) lumaAdjustOptions.push(slider('clipMax', 'Clip Max', 0, 100, 100))
	// H4K Mask uses 0~100% on every edge
	if (isH4K && supports(self, 'luma', 'MaskEnable')) lumaAdjustOptions.push(onoff('maskEnable', 'Mask Enable', 0))
	if (isH4K && supports(self, 'luma', 'MaskLeft')) lumaAdjustOptions.push(slider('maskLeft', 'Mask Left', 0, 100, 0))
	if (isH4K && supports(self, 'luma', 'MaskTop')) lumaAdjustOptions.push(slider('maskTop', 'Mask Top', 0, 100, 0))
	if (isH4K && supports(self, 'luma', 'MaskRight'))
		lumaAdjustOptions.push(slider('maskRight', 'Mask Right', 0, 100, 100))
	if (isH4K && supports(self, 'luma', 'MaskBottom'))
		lumaAdjustOptions.push(slider('maskBottom', 'Mask Bottom', 0, 100, 100))
	actions['luma_adjust'] = {
		name: 'LUMA Adjust',
		description: 'LUMA Zoom Size / Key PosX / Key PosY / Clip / Gain / Tolerance / Clip Range / Mask',
		options: lumaAdjustOptions,
		callback: async (event) => {
			const o = event.options
			await self.sendProtocolField('luma', 'Size', Number(o.size), 'LUMA Zoom Size')
			await self.sendProtocolField('luma', 'PosX', Number(o.posx), 'LUMA Key PositionX')
			await self.sendProtocolField('luma', 'PosY', Number(o.posy), 'LUMA Key PositionY')
			// H4K fields (absent on 0617, skipped automatically); legacy -1 values are treated as 0
			const extras: Array<[string, string]> = [
				['tolerance', 'Tolerance'],
				['toleranceMin', 'ToleranceMin'],
				['toleranceMax', 'ToleranceMax'],
				['clipMin', 'ClipMin'],
				['clipMax', 'ClipMax'],
				['maskEnable', 'MaskEnable'],
				['maskLeft', 'MaskLeft'],
				['maskTop', 'MaskTop'],
				['maskRight', 'MaskRight'],
				['maskBottom', 'MaskBottom'],
			]
			for (const [opt, field] of extras) {
				if (o[opt] === undefined) continue
				await self.sendProtocolField('luma', field, Math.max(0, Number(o[opt])), `LUMA ${field}`)
			}
			await self.sendProtocolField('luma', 'Clip', Math.max(0, Number(o.clip ?? 0)), 'LUMA Clip')
			if (o.gain !== undefined) {
				await self.sendProtocolField('luma', 'Gain', Number(o.gain), 'LUMA Gain')
			}
		},
	}
	if (supports(self, 'luma', 'Invert')) {
		actions['luma_invert'] = {
			name: 'LUMA Invert Key',
			description: 'LUMA Invert Key (0:OFF / 1:ON)',
			options: [onoff('value', 'State')],
			callback: async (event) => {
				await self.sendProtocolField('luma', 'Invert', Number(event.options.value), 'LUMA Invert Key')
			},
		}
	}
	actions['luma_mask'] = {
		name: 'LUMA Mask',
		description: 'LUMA Mask enable + Left/Top/Right/Bottom (0~100%, left must not exceed right)',
		options: [
			onoff('enable', 'Enable'),
			slider('left', 'Mask Left', 0, isH4K ? 100 : 50, 0),
			slider('top', 'Mask Top', 0, isH4K ? 100 : 50, 0),
			slider('right', 'Mask Right', isH4K ? 0 : 50, 100, 100),
			slider('bottom', 'Mask Bottom', isH4K ? 0 : 50, 100, 100),
		],
		callback: async (event) => {
			const o = event.options
			const left = Number(o.left)
			const top = Number(o.top)
			const right = Number(o.right)
			const bottom = Number(o.bottom)
			await self.sendProtocolField('luma', 'MaskEnable', Number(o.enable), 'LUMA Mask Enable')
			// Documented constraint: left must not exceed right, top must not exceed bottom
			await self.sendProtocolField('luma', 'MaskLeft', Math.min(left, right), 'LUMA Mask Left')
			await self.sendProtocolField('luma', 'MaskTop', Math.min(top, bottom), 'LUMA Mask Top')
			await self.sendProtocolField('luma', 'MaskRight', Math.max(right, left), 'LUMA Mask Right')
			await self.sendProtocolField('luma', 'MaskBottom', Math.max(bottom, top), 'LUMA Mask Bottom')
		},
	}
}

// ==================== CHROMA ====================
/**
 * CHROMA (0x0032)
 * Fields: 0=Status,1=KeySource,2=KeyType,6=Size,7=PosX,8=PosY,9=Similarity,10=Smooth,
 *         11=Spill,12=Opacity,13=Brightness,14=Contrast,15=Saturation,
 *         16=MaskEnable,17=MaskLeft,18=MaskTop,19=MaskRight,20=MaskBottom
 */
function registerChromaActions(self: ModuleInstance, actions: CompanionActionDefinitions): void {
	// H4K: Key Color Type is only Red/Green/Blue, Size 0~100, with Tolerance/Softness/Clip/Correction/Mask
	// Identify H4K by its key-press layout; 0605 also declares keyType (0x0020) but is not H4K.
	const isH4K = self.getProtocolFamilyInfo().keyPressFormat === 'keytype'
	actions['chroma_status'] = {
		name: 'CHROMA Status',
		description: 'Set CHROMA status',
		options: [{ type: 'dropdown', id: 'status', label: 'Status', choices: STATUS_CHOICES, default: 0 }],
		callback: async (event) => {
			const status = Number(event.options.status)
			// H4K: PIP / LUMA / CHROMA are mutually exclusive, so close the other layers first (old families return immediately)
			if (status >= 1) await self.closeOtherKeys('chroma')
			await self.sendProtocolField('chroma', 'Status', status, 'CHROMA Status')
			if (status >= 1) self.markKeyTypeLocal(2)
		},
	}
	actions['chroma_key_source'] = {
		name: 'CHROMA Key Source',
		description: 'Select the CHROMA key source',
		options: [
			{
				type: 'dropdown',
				id: 'value',
				label: 'Source',
				choices: keySourcesOf(self),
				default: defaultSourceId(keySourcesOf(self)),
			},
		],
		callback: async (event) => {
			await self.sendProtocolField('chroma', 'KeySource', Number(event.options.value), 'CHROMA Key Source')
		},
	}
	actions['chroma_key_type'] = {
		name: 'CHROMA Key Color Type',
		description: 'CHROMA Key Color Type (H4K: Red/Green/Blue)',
		options: [
			{
				type: 'dropdown',
				id: 'value',
				label: 'Type',
				choices: isH4K ? H4K_KEY_COLOR_CHOICES : CHROMA_KEY_TYPE_CHOICES,
				default: 0,
			},
		],
		callback: async (event) => {
			await self.sendProtocolField('chroma', 'KeyType', Number(event.options.value), 'CHROMA Key Color Type')
		},
	}
	// Build option fields from the protocol fields (e.g. H4K has no Spill/Opacity, but adds Angle/Tolerance/Softness/Clip/Correction/Color)
	const chromaAdjustOptions: AdjustOption[] = []
	if (supports(self, 'chroma', 'Size'))
		chromaAdjustOptions.push(
			isH4K ? slider('size', 'Zoom Size', 0, 100, 100) : slider('size', 'Zoom Size', 12, 100, 100),
		)
	if (supports(self, 'chroma', 'PosX')) chromaAdjustOptions.push(slider('posx', 'Key PositionX', 0, 100, 50))
	if (supports(self, 'chroma', 'PosY')) chromaAdjustOptions.push(slider('posy', 'Key PositionY', 0, 100, 50))
	// 0617 fields (Similarity/Smooth/Spill/Opacity are its own fields)
	if (supports(self, 'chroma', 'Similarity')) chromaAdjustOptions.push(slider('similarity', 'Similarity', 0, 100, 50))
	if (supports(self, 'chroma', 'Smooth')) chromaAdjustOptions.push(slider('smooth', 'Smoothness', 0, 255, 0))
	if (supports(self, 'chroma', 'Spill')) chromaAdjustOptions.push(slider('spill', 'Spill', 0, 255, 0))
	if (supports(self, 'chroma', 'Opacity')) chromaAdjustOptions.push(slider('opacity', 'Opacity', 0, 100, 100))
	if (supports(self, 'chroma', 'Brightness')) chromaAdjustOptions.push(slider('brightness', 'Brightness', 0, 100, 50))
	if (supports(self, 'chroma', 'Contrast')) chromaAdjustOptions.push(slider('contrast', 'Contrast', 0, 100, 50))
	if (supports(self, 'chroma', 'Saturation')) chromaAdjustOptions.push(slider('saturation', 'Saturation', 0, 100, 50))
	// H4K fields (Angle / Tolerance / Softness / Clip range / Correction / RGB)
	if (supports(self, 'chroma', 'Angle')) chromaAdjustOptions.push(slider('angle', 'Angle', 0, 100, 50))
	if (supports(self, 'chroma', 'Tolerance')) chromaAdjustOptions.push(slider('tolerance', 'Tolerance', 0, 100, 50))
	if (supports(self, 'chroma', 'Softness')) chromaAdjustOptions.push(slider('softness', 'Softness', 0, 100, 0))
	if (supports(self, 'chroma', 'Clip')) {
		chromaAdjustOptions.push({
			type: 'dropdown',
			id: 'clip',
			label: 'Key Clip',
			choices: [
				{ id: 0, label: 'Off' },
				{ id: 1, label: 'On' },
				{ id: 2, label: 'Curve' },
			],
			default: 0,
		})
	}
	if (supports(self, 'chroma', 'ClipMin')) chromaAdjustOptions.push(slider('clipMin', 'Clip Min', 0, 100, 0))
	if (supports(self, 'chroma', 'ClipMax')) chromaAdjustOptions.push(slider('clipMax', 'Clip Max', 0, 100, 100))
	if (supports(self, 'chroma', 'Correction')) {
		chromaAdjustOptions.push({
			type: 'dropdown',
			id: 'correction',
			label: 'Correction',
			choices: [
				{ id: 0, label: 'Off' },
				{ id: 1, label: 'Red' },
				{ id: 2, label: 'Green' },
				{ id: 3, label: 'Blue' },
			],
			default: 0,
		})
	}
	if (supports(self, 'chroma', 'CorrectionVal'))
		chromaAdjustOptions.push(slider('correctionVal', 'Correction Value', 0, 100, 0))
	if (supports(self, 'chroma', 'ColorRed')) chromaAdjustOptions.push(slider('colorRed', 'Red Adjust', 0, 100, 50))
	if (supports(self, 'chroma', 'ColorGreen')) chromaAdjustOptions.push(slider('colorGreen', 'Green Adjust', 0, 100, 50))
	if (supports(self, 'chroma', 'ColorBlue')) chromaAdjustOptions.push(slider('colorBlue', 'Blue Adjust', 0, 100, 50))
	if (isH4K && supports(self, 'chroma', 'MaskEnable')) chromaAdjustOptions.push(onoff('maskEnable', 'Mask Enable', 0))
	if (isH4K && supports(self, 'chroma', 'MaskLeft'))
		chromaAdjustOptions.push(slider('maskLeft', 'Mask Left', 0, 100, 0))
	if (isH4K && supports(self, 'chroma', 'MaskTop')) chromaAdjustOptions.push(slider('maskTop', 'Mask Top', 0, 100, 0))
	if (isH4K && supports(self, 'chroma', 'MaskRight'))
		chromaAdjustOptions.push(slider('maskRight', 'Mask Right', 0, 100, 100))
	if (isH4K && supports(self, 'chroma', 'MaskBottom'))
		chromaAdjustOptions.push(slider('maskBottom', 'Mask Bottom', 0, 100, 100))
	actions['chroma_adjust'] = {
		name: 'CHROMA Adjust',
		description:
			'CHROMA Size/Pos/Angle/Tolerance/Softness/Clip/Correction/RGB/Mask (0617: Similarity/Smooth/Spill/Opacity)',
		options: chromaAdjustOptions,
		callback: async (event) => {
			const o = event.options
			await self.sendProtocolField('chroma', 'Size', Number(o.size), 'CHROMA Zoom Size')
			await self.sendProtocolField('chroma', 'PosX', Number(o.posx), 'CHROMA Key PositionX')
			await self.sendProtocolField('chroma', 'PosY', Number(o.posy), 'CHROMA Key PositionY')
			// 0617 fields (absent on H4K, skipped automatically)
			const legacy: Array<[string, string]> = [
				['similarity', 'Similarity'],
				['smooth', 'Smooth'],
				['spill', 'Spill'],
				['opacity', 'Opacity'],
				['brightness', 'Brightness'],
				['contrast', 'Contrast'],
				['saturation', 'Saturation'],
			]
			for (const [opt, field] of legacy) {
				if (o[opt] === undefined) continue
				await self.sendProtocolField('chroma', field, Number(o[opt]), `CHROMA ${field}`)
			}
			// H4K fields (absent on 0617, skipped automatically)
			const extras: Array<[string, string]> = [
				['angle', 'Angle'],
				['tolerance', 'Tolerance'],
				['softness', 'Softness'],
				['clip', 'Clip'],
				['correction', 'Correction'],
				['correctionVal', 'CorrectionVal'],
				['colorRed', 'ColorRed'],
				['colorGreen', 'ColorGreen'],
				['colorBlue', 'ColorBlue'],
				['maskEnable', 'MaskEnable'],
				['maskLeft', 'MaskLeft'],
				['maskTop', 'MaskTop'],
				['maskRight', 'MaskRight'],
				['maskBottom', 'MaskBottom'],
			]
			// Clip_Min <= Clip_Max (computed first, then sent together)
			// H4K fields (absent on 0617, skipped automatically); legacy -1 values are treated as 0
			const cMin = Math.max(0, Math.min(Number(o.clipMin ?? 0), Number(o.clipMax ?? 100)))
			const cMax = Math.max(0, Math.max(Number(o.clipMin ?? 0), Number(o.clipMax ?? 100)))
			for (const [opt, field] of extras) {
				if (o[opt] === undefined) continue
				let v = Math.max(0, Number(o[opt]))
				if (field === 'ClipMin') v = cMin
				if (field === 'ClipMax') v = cMax
				await self.sendProtocolField('chroma', field, v, `CHROMA ${field}`)
			}
		},
	}
	actions['chroma_mask'] = {
		name: 'CHROMA Mask',
		description: 'CHROMA Mask enable + Left/Top/Right/Bottom (0~100%, left must not exceed right)',
		options: [
			onoff('enable', 'Enable'),
			slider('left', 'Mask Left', 0, isH4K ? 100 : 50, 0),
			slider('top', 'Mask Top', 0, isH4K ? 100 : 50, 0),
			slider('right', 'Mask Right', isH4K ? 0 : 50, 100, 100),
			slider('bottom', 'Mask Bottom', isH4K ? 0 : 50, 100, 100),
		],
		callback: async (event) => {
			const o = event.options
			const left = Number(o.left)
			const top = Number(o.top)
			const right = Number(o.right)
			const bottom = Number(o.bottom)
			await self.sendProtocolField('chroma', 'MaskEnable', Number(o.enable), 'CHROMA Mask Enable')
			await self.sendProtocolField('chroma', 'MaskLeft', Math.min(left, right), 'CHROMA Mask Left')
			await self.sendProtocolField('chroma', 'MaskTop', Math.min(top, bottom), 'CHROMA Mask Top')
			await self.sendProtocolField('chroma', 'MaskRight', Math.max(right, left), 'CHROMA Mask Right')
			await self.sendProtocolField('chroma', 'MaskBottom', Math.max(bottom, top), 'CHROMA Mask Bottom')
		},
	}
}

// ==================== DSK ====================
/**
 * DSK (0x0040)
 * Fields: 0=Tie,1=Status,2=FillSource,3=KeySource,4=Clip,5=Gain,6=Invert,
 *         7=MaskEnable,8=MaskLeft,9=MaskTop,10=MaskRight,11=MaskBottom
 */
function registerDskActions(self: ModuleInstance, actions: CompanionActionDefinitions): void {
	actions['dsk_status'] = {
		name: 'DSK Status',
		description: 'Set DSK status',
		options: [{ type: 'dropdown', id: 'status', label: 'Status', choices: STATUS_CHOICES, default: 0 }],
		callback: async (event) => {
			await self.sendProtocolField('dsk', 'Status', Number(event.options.status), 'DSK Status')
		},
	}
	if (supports(self, 'dsk', 'FillSource')) {
		actions['dsk_fill_source'] = {
			name: 'DSK Fill Source',
			description: 'Select the DSK fill source',
			options: [
				{
					type: 'dropdown',
					id: 'value',
					label: 'Source',
					choices: keySourcesOf(self),
					default: defaultSourceId(keySourcesOf(self)),
				},
			],
			callback: async (event) => {
				await self.sendProtocolField('dsk', 'FillSource', Number(event.options.value), 'DSK Fill Source')
			},
		}
	}
	actions['dsk_key_source'] = {
		name: 'DSK Key Source',
		description: 'Select the DSK key source',
		options: [
			{
				type: 'dropdown',
				id: 'value',
				label: 'Source',
				choices: keySourcesOf(self),
				default: defaultSourceId(keySourcesOf(self)),
			},
		],
		callback: async (event) => {
			await self.sendProtocolField('dsk', 'KeySource', Number(event.options.value), 'DSK Key Source')
		},
	}
	if (supports(self, 'dsk', 'Tie')) {
		actions['dsk_tie'] = {
			name: 'DSK Tie',
			description: 'DSK Tie (0:OFF / 1:ON)',
			options: [onoff('value', 'State')],
			callback: async (event) => {
				await self.sendProtocolField('dsk', 'Tie', Number(event.options.value), 'DSK Tie')
			},
		}
	}
	const dskAdjustOptions: CompanionInputFieldNumber[] = []
	if (supports(self, 'dsk', 'Clip')) dskAdjustOptions.push(slider('clip', 'Clip', 0, 100, 50))
	if (supports(self, 'dsk', 'Gain')) dskAdjustOptions.push(slider('gain', 'Gain', 0, 100, 50))
	actions['dsk_adjust'] = {
		name: 'DSK Adjust',
		description: 'DSK Clip / Gain',
		options: dskAdjustOptions,
		callback: async (event) => {
			const o = event.options
			await self.sendProtocolField('dsk', 'Clip', Number(o.clip), 'DSK Clip')
			await self.sendProtocolField('dsk', 'Gain', Number(o.gain), 'DSK Gain')
		},
	}
	if (supports(self, 'dsk', 'Invert')) {
		actions['dsk_invert'] = {
			name: 'DSK Invert',
			description: 'DSK Invert (0:OFF / 1:ON)',
			options: [onoff('value', 'State')],
			callback: async (event) => {
				await self.sendProtocolField('dsk', 'Invert', Number(event.options.value), 'DSK Invert')
			},
		}
	}
	actions['dsk_mask'] = {
		name: 'DSK Mask',
		description: 'DSK Mask enable + Left/Top/Right/Bottom',
		options: [
			onoff('enable', 'Enable'),
			slider('left', 'Mask Left', 0, 50, 0),
			slider('top', 'Mask Top', 0, 50, 0),
			slider('right', 'Mask Right', 50, 100, 100),
			slider('bottom', 'Mask Bottom', 50, 100, 100),
		],
		callback: async (event) => {
			const o = event.options
			await self.sendProtocolField('dsk', 'MaskEnable', Number(o.enable), 'DSK Mask Enable')
			await self.sendProtocolField('dsk', 'MaskLeft', Number(o.left), 'DSK Mask Left')
			await self.sendProtocolField('dsk', 'MaskTop', Number(o.top), 'DSK Mask Top')
			await self.sendProtocolField('dsk', 'MaskRight', Number(o.right), 'DSK Mask Right')
			await self.sendProtocolField('dsk', 'MaskBottom', Number(o.bottom), 'DSK Mask Bottom')
		},
	}
}

// ==================== LOGO ====================
/**
 * LOGO (0x0041)
 * Fields: 0=Status,1=Select,2=PosX,3=PosY,4=Size,5=Opacity
 */
function registerLogoActions(self: ModuleInstance, actions: CompanionActionDefinitions): void {
	actions['logo_status'] = {
		name: 'LOGO Status',
		description: 'Set LOGO status',
		options: [{ type: 'dropdown', id: 'status', label: 'Status', choices: STATUS_CHOICES, default: 0 }],
		callback: async (event) => {
			await self.sendProtocolField('logo', 'Status', Number(event.options.status), 'LOGO Status')
		},
	}
	actions['logo_select'] = {
		name: 'LOGO Select',
		description: 'Select the logo to display',
		options: [
			{
				type: 'dropdown',
				id: 'value',
				label: 'Logo',
				choices: Array.from({ length: self.getProtocolFamilyInfo().logoCount }, (_, n) => ({
					id: n,
					label: `Logo ${n + 1}`,
				})),
				default: 0,
			},
		],
		callback: async (event) => {
			await self.sendProtocolField('logo', 'Select', Number(event.options.value), 'LOGO Select')
		},
	}
	const logoAdjustOptions: CompanionInputFieldNumber[] = []
	if (supports(self, 'logo', 'PosX')) logoAdjustOptions.push(slider('posx', 'PositionX', 0, 100, 50))
	if (supports(self, 'logo', 'PosY')) logoAdjustOptions.push(slider('posy', 'PositionY', 0, 100, 50))
	if (supports(self, 'logo', 'Size')) logoAdjustOptions.push(slider('size', 'Size', 5, 20, 10))
	if (supports(self, 'logo', 'Opacity')) logoAdjustOptions.push(slider('opacity', 'Opacity', 20, 100, 100))
	actions['logo_adjust'] = {
		name: 'LOGO Adjust',
		description: 'LOGO PosX/PosY/Size/Opacity',
		options: logoAdjustOptions,
		callback: async (event) => {
			const o = event.options
			await self.sendProtocolField('logo', 'PosX', Number(o.posx), 'LOGO PositionX')
			await self.sendProtocolField('logo', 'PosY', Number(o.posy), 'LOGO PositionY')
			await self.sendProtocolField('logo', 'Size', Number(o.size), 'LOGO Size')
			await self.sendProtocolField('logo', 'Opacity', Number(o.opacity), 'LOGO Opacity')
		},
	}
}

// ==================== TRANSITIONS ====================
/**
 * TRANSITIONS
 * 0x0020: 0~3 = Wipe1~4 style, 4 = Direction (0:Normal/1:Invert/2:Flip-Flop)
 * 0x0010 keys: Wipe1~4=27~30, MIX=31, DIP=32 (0617 values; H4K uses its own key map)
 */
function registerTransitionActions(self: ModuleInstance, actions: CompanionActionDefinitions): void {
	// Wipe count and key values follow the protocol family (0617: 4; H4K: 3)
	const family = self.getProtocolFamilyInfo()
	const keys = family.keyMap
	for (let n = 1; n <= family.wipeCount; n++) {
		const keyVal = keys.wipe[n - 1]
		const label = `WIPE${n}`
		actions[`trans_wipe${n}`] = {
			name: `Transition ${label}`,
			description: `Set ${label} style and take it to air`,
			options: [
				{
					type: 'dropdown',
					id: 'style',
					label: `${label} Style`,
					choices: family.wipeStyles,
					default: family.wipeStyles[0]?.id ?? 0,
				},
			],
			callback: async (event) => {
				// Convert the style by the family offset (both H4K and 0617 use 0, so the dropdown id is the sent value)
				const styleValue = Number(event.options.style) - (family.wipeStyleOffset ?? 0)
				// 0605 only: one Wipe command (0x0016) carries the style, and taking it to air means
				// Transition-Effects = Wipe (0x0015 Effect=0) -- there is no WIPE key on this device.
				if (family.syncReports) {
					await self.sendProtocolField('wipe', 'Style', styleValue, `${label} Style`)
					await self.sendProtocolField('transitionEffect', 'Effect', 0, 'Transition Effect = Wipe')
					return
				}
				// H4K only: arm the write check so the 0x0120 read-back logs which WipeN actually received it
				if (family.queryAllOnConnect) self.armWipeCheck(n, styleValue)
				await self.sendProtocolField('transition', `Wipe${n}`, styleValue, `${label} Style`)
				if (keyVal !== undefined) {
					await self.sendToDevice('KEY_PRESS', { keyVal })
				} else {
					self.log('warn', `[Transition] ${label} has no key value; style was set but not taken to air`)
				}
				// H4K only: read back 0x0120 (the log prints Wipe1/2/3 on the device) to verify the style reached the right channel
				if (family.queryAllOnConnect) {
					self.schedule(() => void self.queryTransitionOnce(), 250)
				}
			},
		}
	}

	// Combined action: pick a wipe channel + style in one go (only for families with mergeWipeStyleAction, e.g. H4K;
	// 0617/0605 keep their trans_wipe1~4 action list completely unchanged)
	if (family.mergeWipeStyleAction) {
		actions['trans_wipe_style'] = {
			name: 'Transition WIPE Style (Wipe1/2/3)',
			description: 'Set the style of a WIPE channel, optionally pressing that WIPE key to switch to it',
			options: [
				{
					type: 'dropdown',
					id: 'wipe',
					label: 'Wipe Channel',
					choices: Array.from({ length: family.wipeCount }, (_, i) => ({ id: i + 1, label: `WIPE${i + 1}` })),
					default: 1,
				},
				{
					type: 'dropdown',
					id: 'style',
					label: 'Style',
					choices: family.wipeStyles,
					default: family.wipeStyles[0]?.id ?? 0,
				},
				{
					type: 'checkbox',
					id: 'press',
					label: 'Also press the WIPE key (switch to this channel)',
					default: true,
				},
			],
			callback: async (event) => {
				const n = Number(event.options.wipe)
				const styleValue = Number(event.options.style) - (family.wipeStyleOffset ?? 0)
				const press = Boolean(event.options.press)
				if (family.queryAllOnConnect) self.armWipeCheck(n, styleValue)
				await self.sendProtocolField('transition', `Wipe${n}`, styleValue, `WIPE${n} Style`)
				if (press) {
					const keyVal = keys.wipe[n - 1]
					if (keyVal !== undefined) await self.sendToDevice('KEY_PRESS', { keyVal })
				}
				// H4K only: read back 0x0120 to verify the style reached the right channel
				if (family.queryAllOnConnect) {
					self.schedule(() => void self.queryTransitionOnce(), 250)
				}
			},
		}
	}

	// MIX / DIP / FREEZE: 0x0010 keys (combined into one dropdown)
	actions['trans_effect'] = {
		name: 'Transition MIX / DIP / FREEZE',
		description: 'Press MIX / DIP / FREEZE',
		options: [
			{
				type: 'dropdown',
				id: 'value',
				label: 'Effect',
				choices: [
					{ id: 'mix', label: 'MIX' },
					{ id: 'dip', label: 'DIP' },
					{ id: 'freeze', label: 'FREEZE' },
				],
				default: 'mix',
			},
		],
		callback: async (event) => {
			const id = String(event.options.value)
			// 0605 only: MIX/DIP are transition effects (0x0015: 2=Mix, 4=Dip) and FREEZE is
			// Still (0x0014). Doc 3.1.6: VS0605E supports PVW still only, so StillType is always 2.
			if (family.syncReports) {
				if (id === 'freeze') {
					await self.sendProtocolField('freeze', 'StillType', 2, 'FREEZE (PVW still)')
				} else {
					await self.sendProtocolField('transitionEffect', 'Effect', id === 'mix' ? 2 : 4, id.toUpperCase())
				}
				return
			}
			const keyVal = resolveKeyId(self, id)
			if (keyVal !== undefined) await self.sendToDevice('KEY_PRESS', { keyVal })
		},
	}

	// Direction: Normal / Invert / Flip-Flop (combined into one dropdown)
	actions['trans_direction'] = {
		name: 'Transition Direction',
		description: 'Set transition direction: Normal / Invert / Flip-Flop',
		options: [{ type: 'dropdown', id: 'value', label: 'Direction', choices: DIRECTION_CHOICES, default: 0 }],
		callback: async (event) => {
			// 0605 only: Direction is a field of the Wipe command (0x0016), not of a transition table
			const cmdKey = family.syncReports ? 'wipe' : 'transition'
			await self.sendProtocolField(cmdKey, 'Direction', Number(event.options.value), 'Transition Direction')
		},
	}
}

// ==================== AUDIO ====================
/**
 * Audio (0x0050) fields:
 *   0=Mute,1=AllAfv,2=Reset,3=MasterEn,4=MasterVol,5=EarEn,6=EarVol,7=EarSoc,
 *   8~31=IN1~IN6 (EN/VOL/AFV/DELAY per channel),
 *   32=MicXlrMode(0:MIC/MIX,1:XLR), 33~37=MIC1(EN/Guitar/PreGain/VOL/Delay), 38~42=MIC2,
 *   43~45=XLR(EN/VOL/Delay), 46~48=LineIn(EN/VOL/Delay)
 * Note: XLR and MIC1~2 are mutually exclusive, controlled by MicXlrMode(32).
 */
const AUDIO_IN_CHOICES = [
	{ id: 1, label: 'IN1' },
	{ id: 2, label: 'IN2' },
	{ id: 3, label: 'IN3' },
	{ id: 4, label: 'IN4' },
	{ id: 5, label: 'IN5' },
	{ id: 6, label: 'IN6' },
]
const AUDIO_MIC_CHOICES = [
	{ id: 1, label: 'MIC1' },
	{ id: 2, label: 'MIC2' },
]
const AUDIO_MIC_XLR_MODE_CHOICES = [
	{ id: 0, label: 'MIC' },
	{ id: 1, label: 'XLR' },
]

/** Register the AUDIO group actions (set command 0x0050) - each action controls one function only */
function registerAudioActions(self: ModuleInstance, actions: CompanionActionDefinitions): void {
	const family = self.getProtocolFamilyInfo()

	// 1) Channel-less switches (registered when the protocol has the field; XLR/LineIn are 0617 only)
	const simpleToggles: Array<[string, string, string]> = [
		['audio_all_afv', 'Audio All AFV', 'AllAfv'],
		['audio_master_en', 'Audio PGM OUT Enable', 'MasterEnable'],
		['audio_ear_en', 'Audio Earphone Enable', 'EarEnable'],
		['audio_xlr_en', 'Audio XLR Enable', 'XlrEnable'],
		['audio_line_en', 'Audio Line In Enable', 'LineInEnable'],
	]
	for (const [id, label, field] of simpleToggles) {
		if (!supports(self, 'audio', field)) continue
		// H4K has no All AFV (the protocol field stays in the layout, only the UI is not registered)
		if (id === 'audio_all_afv' && family.hideAllAfvAction) continue
		actions[id] = {
			name: label,
			description: label,
			options: [onoff('value', 'State')],
			callback: async (event) => {
				await self.sendProtocolField('audio', field, Number(event.options.value), label)
			},
		}
	}

	// 2) Channel-less sliders (Volume / Delay)
	const simpleSliders: Array<[string, string, string, number, number, number]> = [
		['audio_master_vol', 'Audio PGM OUT Volume', 'MasterVolume', 0, 72, 50],
		['audio_ear_vol', 'Audio Earphone Volume', 'EarVolume', 0, 72, 50],
		['audio_xlr_vol', 'Audio XLR Volume', 'XlrVolume', 0, 72, 50],
		['audio_xlr_delay', 'Audio XLR Delay', 'XlrDelay', 0, 100, 0],
		['audio_line_vol', 'Audio Line In Volume', 'LineInVolume', 0, 72, 50],
		['audio_line_delay', 'Audio Line In Delay', 'LineInDelay', 0, 100, 0],
	]
	for (const [id, label, field, min, max, def] of simpleSliders) {
		if (!supports(self, 'audio', field)) continue
		actions[id] = {
			name: label,
			description: label,
			options: [slider('value', 'Value', min, max, def)],
			callback: async (event) => {
				await self.sendProtocolField('audio', field, Number(event.options.value), label)
			},
		}
	}

	// 3) Earphone source (dropdown): input count follows the family; MIC / Line In only when supported
	//    - 0617: PGM + IN1~6 + MIC1/2 + Line In (10 entries, same as before)
	//    - H4K : PGM + IN1~4 + MIC1/2 (no IN5/IN6, no Line In)
	if (supports(self, 'audio', 'EarSource')) {
		const earSources: Array<{ id: number; label: string }> = [{ id: 0, label: 'PGM' }]
		for (let n = 1; n <= family.inputCount; n++) earSources.push({ id: n, label: `IN${n}` })
		if (supports(self, 'audio', 'Mic1Enable')) earSources.push({ id: 7, label: 'MIC1' })
		if (supports(self, 'audio', 'Mic2Enable')) earSources.push({ id: 8, label: 'MIC2' })
		if (supports(self, 'audio', 'LineInEnable')) earSources.push({ id: 9, label: 'Line In' })
		actions['audio_ear_src'] = {
			name: 'Audio Earphone Source',
			description: 'Select the earphone source',
			options: [{ type: 'dropdown', id: 'value', label: 'Source', choices: earSources, default: 0 }],
			callback: async (event) => {
				await self.sendProtocolField('audio', 'EarSource', Number(event.options.value), 'Earphone Source')
			},
		}
	}

	// 4) IN channels: one action per function (with a channel dropdown); channel count follows the family (0617=6 / H4K=4)
	const inFns: Array<[string, string, boolean, number, number, number, string]> = [
		['audio_in_en', 'Audio IN Enable', true, 0, 0, 0, 'Enable'],
		['audio_in_vol', 'Audio IN Volume', false, 0, 72, 50, 'Volume'],
		['audio_in_afv', 'Audio IN AFV', true, 0, 0, 0, 'Afv'],
		['audio_in_delay', 'Audio IN Delay', false, 0, 100, 0, 'Delay'],
	]
	for (const [id, label, isToggle, min, max, def, suffix] of inFns) {
		if (!supports(self, 'audio', `In1${suffix}`)) continue
		actions[id] = {
			name: label,
			description: `${label} (IN1~IN${family.inputCount})`,
			options: [
				{
					type: 'dropdown',
					id: 'channel',
					label: 'Channel',
					choices: AUDIO_IN_CHOICES.slice(0, family.inputCount),
					default: 1,
				},
				isToggle ? onoff('value', 'State') : slider('value', 'Value', min, max, def),
			],
			callback: async (event) => {
				const ch = Number(event.options.channel)
				await self.sendProtocolField('audio', `In${ch}${suffix}`, Number(event.options.value), label)
			},
		}
	}

	// 5) MIC1~2: one action per function (Guitar/PreGain/Delay are 0617 only)
	const micFns: Array<[string, string, boolean, number, number, number, string]> = [
		['audio_mic_en', 'Audio MIC Enable', true, 0, 0, 0, 'Enable'],
		['audio_mic_guitar', 'Audio MIC Guitar', true, 0, 0, 0, 'Guitar'],
		['audio_mic_pregain', 'Audio MIC Pre-Gain', false, 0, 14, 0, 'PreGain'],
		['audio_mic_vol', 'Audio MIC Volume', false, 0, 72, 50, 'Volume'],
		['audio_mic_delay', 'Audio MIC Delay', false, 0, 100, 0, 'Delay'],
	]
	for (const [id, label, isToggle, min, max, def, suffix] of micFns) {
		if (!supports(self, 'audio', `Mic1${suffix}`)) continue
		actions[id] = {
			name: label,
			description: `${label} (MIC1~2)`,
			options: [
				{ type: 'dropdown', id: 'channel', label: 'Channel', choices: AUDIO_MIC_CHOICES, default: 1 },
				isToggle ? onoff('value', 'State') : slider('value', 'Value', min, max, def),
			],
			callback: async (event) => {
				const ch = Number(event.options.channel)
				await self.sendProtocolField('audio', `Mic${ch}${suffix}`, Number(event.options.value), label)
			},
		}
	}

	// 6) Reset (not offered on H4K: hideAudioResetAction; the Reset field stays in the layout)
	if (supports(self, 'audio', 'Reset') && !family.hideAudioResetAction) {
		actions['audio_reset'] = {
			name: 'Audio Reset',
			description: 'Reset all audio settings to defaults',
			options: [],
			callback: async () => {
				await self.sendProtocolField('audio', 'Reset', 1, 'Audio Reset')
			},
		}
	}

	// 7) MIC / XLR mode (XLR and MIC are mutually exclusive; 0617 only)
	if (supports(self, 'audio', 'MicXlrMode')) {
		actions['audio_mic_xlr_mode'] = {
			name: 'Audio MIC / XLR Mode',
			description: 'Select the MIC/XLR mode',
			options: [{ type: 'dropdown', id: 'value', label: 'Mode', choices: AUDIO_MIC_XLR_MODE_CHOICES, default: 0 }],
			callback: async (event) => {
				await self.sendProtocolField('audio', 'MicXlrMode', Number(event.options.value), 'MIC/XLR Mode')
			},
		}
	}
}

// ==================== TBAR ====================
/** T-Bar move (0x0010, Param_Vaild=1 T_Bar_val; UI scale 0~500) */
function registerTbarActions(self: ModuleInstance, actions: CompanionActionDefinitions): void {
	// 0605 has no T-Bar read-back and does not expose T-Bar; skip entirely
	if (self.getProtocolFamilyInfo().syncReports) return
	actions['tbar_move'] = {
		name: 'T-Bar Move',
		description: 'Move T-Bar Up/Down by step (display scale 0-500)',
		options: [
			{
				type: 'dropdown',
				id: 'direction',
				label: 'Direction',
				choices: [
					{ id: 1, label: 'Up' },
					{ id: 0, label: 'Down' },
				],
				default: 1,
			},
			slider('step', 'Step', 1, 500, 10),
			{
				type: 'static-text',
				id: 'current',
				label: 'Current Value (0-500)',
				value: 'The current T-Bar position is available as the variable tbar_value',
			},
		],
		callback: async (event) => {
			await self.moveTBar(Number(event.options.direction), Number(event.options.step))
		},
	}
}

// ==================== VS0605E (SHARK S6) specific ====================
/**
 * Actions for the 0605 standalone protocol, registered ONLY for that family.
 *
 * 0605 differs structurally from 0617 / H4K:
 * - Layer on/off is a dedicated command 0x0020 (Key_type + Key_status), because the
 *   Luma/Chroma/PIP/DSK/LOGO set commands have no Status field at all.
 * - Speed is 0x0010 (Speed_sel + Speed_val), not a transition-table field.
 * - Transition effect is 0x0015 with five values, Wipe softness/direction live in 0x0016,
 *   Dip colour is 0x0017 and Tie is 0x0030.
 * Paired fields are sent in ONE packet via sendProtocolFields (valid bits set together).
 */
const CCP_0605_LAYER_CHOICES = [
	{ id: 1, label: 'LUMA' },
	{ id: 2, label: 'CHROMA' },
	{ id: 3, label: 'PIP1' },
	{ id: 4, label: 'PIP2' },
	{ id: 5, label: 'POP' },
	{ id: 6, label: 'DSK' },
	{ id: 7, label: 'LOGO' },
]
// Doc 3.1.10 defines only 1=PVW and 2=PGM (no OFF value)
const CCP_0605_KEY_STATUS_CHOICES = [
	{ id: 1, label: 'PVW (KEY)' },
	{ id: 2, label: 'PGM (ON AIR)' },
]
const CCP_0605_EFFECT_CHOICES = [
	{ id: 0, label: 'WIPE' },
	{ id: 1, label: 'PUSH' },
	{ id: 2, label: 'MIX' },
	{ id: 3, label: 'GRAPHIC' },
	{ id: 4, label: 'DIP' },
]

function register0605Actions(self: ModuleInstance, actions: CompanionActionDefinitions): void {
	const family = self.getProtocolFamilyInfo()
	// Only the 0605 family declares aggregated sync reports
	if (!family.syncReports) return

	// Layer on/off: 0x0020 Key_type + Key_status must be sent together
	actions['key_status_0605'] = {
		name: 'Key Layer Status',
		description: 'Set a key layer to PVW or PGM (0x0020). 0605 has no Status field in the layer commands.',
		options: [
			{ type: 'dropdown', id: 'layer', label: 'Layer', choices: CCP_0605_LAYER_CHOICES, default: 1 },
			{ type: 'dropdown', id: 'status', label: 'Status', choices: CCP_0605_KEY_STATUS_CHOICES, default: 1 },
		],
		callback: async (event) => {
			const layer = Number(event.options.layer)
			const status = Number(event.options.status)
			const name = CCP_0605_LAYER_CHOICES.find((c) => c.id === layer)?.label ?? `Layer${layer}`
			await self.sendProtocolFields(
				'keyType',
				{ KeyType: layer, KeyStatus: status },
				`${name} -> ${status === 2 ? 'PGM' : 'PVW'}`,
			)
		},
	}

	// Transition speed: 0x0010 Speed_sel + Speed_val (1~100 = 0.1~10.0 s)
	actions['trans_speed_0605'] = {
		name: 'Transition Speed',
		description: 'Set speed1 / speed2 value (0x0010, 1~100 = 0.1~10.0 s)',
		options: [
			{
				type: 'dropdown',
				id: 'sel',
				label: 'Speed',
				choices: [
					{ id: 1, label: 'Speed 1' },
					{ id: 2, label: 'Speed 2' },
				],
				default: 1,
			},
			slider('value', 'Value', 1, 100, 10),
		],
		callback: async (event) => {
			const sel = Number(event.options.sel)
			await self.sendProtocolFields('speed', { SpeedSel: sel, SpeedVal: Number(event.options.value) }, `Speed${sel}`)
		},
	}

	// Transition effect: 0x0015 (all five values, unlike trans_effect which only has MIX/DIP/FREEZE)
	actions['trans_effect_0605'] = {
		name: 'Transition Effect',
		description: 'Select the transition effect (0x0015): Wipe / Push / Mix / Graphic / Dip',
		options: [{ type: 'dropdown', id: 'value', label: 'Effect', choices: CCP_0605_EFFECT_CHOICES, default: 0 }],
		callback: async (event) => {
			const v = Number(event.options.value)
			await self.sendProtocolField(
				'transitionEffect',
				'Effect',
				v,
				`Effect ${CCP_0605_EFFECT_CHOICES.find((c) => c.id === v)?.label ?? v}`,
			)
		},
	}

	// Wipe softness: 0x0016 (style and direction are covered by trans_wipe1 / trans_direction)
	actions['trans_wipe_softness_0605'] = {
		name: 'Transition Wipe Softness',
		description: 'Set wipe softness (0x0016, 0~100)',
		options: [slider('value', 'Softness', 0, 100, 0)],
		callback: async (event) => {
			await self.sendProtocolField('wipe', 'Softness', Number(event.options.value), 'Wipe Softness')
		},
	}

	// Dip colour: 0x0017 R/G/B in one packet
	actions['trans_dip_color_0605'] = {
		name: 'Transition Dip Color',
		description: 'Select DIP effect (0x0015=4) and set the DIP colour (0x0017, R/G/B 0~255)',
		options: [slider('r', 'Red', 0, 255, 0), slider('g', 'Green', 0, 255, 0), slider('b', 'Blue', 0, 255, 0)],
		callback: async (event) => {
			const o = event.options
			// Switch the transition effect to DIP first, otherwise only the colour is stored
			await self.sendProtocolField('transitionEffect', 'Effect', 4, 'Effect DIP')
			await self.sendProtocolFields(
				'dipColor',
				{ ColorRed: Number(o.r), ColorGreen: Number(o.g), ColorBlue: Number(o.b) },
				'Dip Color',
			)
		},
	}

	// Tie: 0x0030
	actions['trans_tie_0605'] = {
		name: 'Transition Tie',
		description: 'Set Tie on/off (0x0030)',
		options: [onoff('value', 'Tie')],
		callback: async (event) => {
			await self.sendProtocolField('tie', 'Tie', Number(event.options.value), 'Tie')
		},
	}

	// ---- POP (0x0026 Source1/Source2/Shortcut; status via 0x0020 Key_type=5) ----
	actions['pop_status'] = {
		name: 'POP Status',
		description: 'Set POP status (PVW / PGM / PVW&PGM)',
		options: [
			{
				type: 'dropdown',
				id: 'status',
				label: 'Status',
				choices: [
					{ id: 1, label: 'PVW' },
					{ id: 2, label: 'PGM' },
					{ id: 3, label: 'PVW&PGM' },
				],
				default: 1,
			},
		],
		callback: async (event) => {
			const status = Number(event.options.status)
			if (status === 3) {
				self.log('info', '[POP] PVW&PGM -> sending PVW then PGM (layer=5)')
				const ok1 = await self.sendProtocolFields('keyType', { KeyType: 5, KeyStatus: 1 }, 'POP PVW')
				if (!ok1) self.log('warn', '[POP] PVW send failed')
				await new Promise((r) => setTimeout(r, 80))
				const ok2 = await self.sendProtocolFields('keyType', { KeyType: 5, KeyStatus: 2 }, 'POP PGM')
				if (!ok2) self.log('warn', '[POP] PGM send failed')
				self.log('info', `[POP] PVW&PGM done (PVW=${ok1}, PGM=${ok2})`)
			} else {
				const label = status === 2 ? 'PGM' : 'PVW'
				self.log('info', `[POP] ${label} (layer=5, status=${status})`)
				const ok = await self.sendProtocolFields('keyType', { KeyType: 5, KeyStatus: status }, `POP ${label}`)
				if (!ok) self.log('warn', `[POP] ${label} send failed`)
			}
			self.schedule(() => void self.queryPipOnce(1), 300)
		},
	}
	actions['pop_source1'] = {
		name: 'POP Source 1',
		description: 'Select POP source 1',
		options: [
			{
				type: 'dropdown',
				id: 'value',
				label: 'Source 1',
				choices: pipSourcesOf(self),
				default: defaultSourceId(pipSourcesOf(self)),
			},
		],
		callback: async (event) => {
			const srcMap = self.getProtocolFamilyInfo().pipSourceSetMap
			const v = Number(event.options.value)
			const sent = srcMap ? (srcMap[v] ?? v) : v
			self.log('info', `[POP] Source1 -> ui=${v}, set=${sent}`)
			const ok = await self.sendProtocolField('pop', 'Source1', sent, 'POP Source1')
			if (!ok) self.log('warn', '[POP] Source1 send failed')
		},
	}
	actions['pop_source2'] = {
		name: 'POP Source 2',
		description: 'Select POP source 2',
		options: [
			{
				type: 'dropdown',
				id: 'value',
				label: 'Source 2',
				choices: pipSourcesOf(self),
				default: defaultSourceId(pipSourcesOf(self)),
			},
		],
		callback: async (event) => {
			const srcMap = self.getProtocolFamilyInfo().pipSourceSetMap
			const v = Number(event.options.value)
			const sent = srcMap ? (srcMap[v] ?? v) : v
			self.log('info', `[POP] Source2 -> ui=${v}, set=${sent}`)
			const ok = await self.sendProtocolField('pop', 'Source2', sent, 'POP Source2')
			if (!ok) self.log('warn', '[POP] Source2 send failed')
		},
	}
	actions['pop_shortcut'] = {
		name: 'POP Shortcut',
		description: 'Set POP shortcut (PVW / PGM / Pop-up Menu)',
		options: [
			{
				type: 'dropdown',
				id: 'value',
				label: 'Shortcut',
				choices: [
					{ id: 0, label: 'PVW' },
					{ id: 1, label: 'PGM' },
					{ id: 2, label: 'Pop-up Menu' },
				],
				default: 0,
			},
		],
		callback: async (event) => {
			const v = Number(event.options.value)
			// Send all three POP fields together (valid=0x07); preserve current sources from report
			const report = self.getReportState('pop')
			const srcMap = self.getProtocolFamilyInfo().pipSourceSetMap
			const s1 = report[1] ?? 0
			const s2 = report[2] ?? 0
			const setS1 = srcMap ? (srcMap[s1] ?? s1) : s1
			const setS2 = srcMap ? (srcMap[s2] ?? s2) : s2
			self.log('info', `[POP] Shortcut -> value=${v}, Source1=${setS1}, Source2=${setS2}`)
			const ok = await self.sendProtocolFields('pop', { Source1: setS1, Source2: setS2, Shortcut: v }, 'POP Shortcut')
			if (!ok) self.log('warn', '[POP] Shortcut send failed')
		},
	}

	// ---- Chroma Key (0x0022; status via 0x0020 Key_type=2) ----
	// Override the generic chroma_status: 0605 SET has no Status field, use 0x0020 instead
	actions['chroma_status'] = {
		name: 'CHROMA Status',
		description: 'Set CHROMA status (PVW / PGM / PVW&PGM)',
		options: [
			{
				type: 'dropdown',
				id: 'status',
				label: 'Status',
				choices: [
					{ id: 1, label: 'PVW' },
					{ id: 2, label: 'PGM' },
					{ id: 3, label: 'PVW&PGM' },
				],
				default: 1,
			},
		],
		callback: async (event) => {
			const status = Number(event.options.status)
			if (status === 3) {
				self.log('info', '[CHROMA] PVW&PGM -> sending PVW then PGM (layer=2)')
				const ok1 = await self.sendProtocolFields('keyType', { KeyType: 2, KeyStatus: 1 }, 'CHROMA PVW')
				if (!ok1) self.log('warn', '[CHROMA] PVW send failed')
				await new Promise((r) => setTimeout(r, 80))
				const ok2 = await self.sendProtocolFields('keyType', { KeyType: 2, KeyStatus: 2 }, 'CHROMA PGM')
				if (!ok2) self.log('warn', '[CHROMA] PGM send failed')
				self.log('info', `[CHROMA] PVW&PGM done (PVW=${ok1}, PGM=${ok2})`)
			} else {
				const label = status === 2 ? 'PGM' : 'PVW'
				self.log('info', `[CHROMA] ${label} (layer=2, status=${status})`)
				const ok = await self.sendProtocolFields('keyType', { KeyType: 2, KeyStatus: status }, `CHROMA ${label}`)
				if (!ok) self.log('warn', `[CHROMA] ${label} send failed`)
			}
		},
	}
	actions['chroma_adjust_0605'] = {
		name: 'CHROMA Adjust',
		description: 'Source / Similarity / Smooth / Spill / Opacity / Brightness / Contrast / Saturation / Mask',
		options: [
			{
				type: 'dropdown',
				id: 'source',
				label: 'Source',
				choices: keySourcesOf(self),
				default: defaultSourceId(keySourcesOf(self)),
			},
			slider('similarity', 'Similarity', 0, 255, 50),
			slider('smooth', 'Smooth', 0, 255, 0),
			slider('spill', 'Spill', 0, 255, 0),
			slider('opacity', 'Opacity', 0, 128, 128),
			slider('brightness', 'Brightness', 0, 100, 50),
			slider('contrast', 'Contrast', 0, 100, 50),
			slider('saturation', 'Saturation', 0, 100, 50),
			onoff('maskEnable', 'Mask Enable'),
			slider('maskTop', 'Mask Top', 0, 100, 0),
			slider('maskLeft', 'Mask Left', 0, 100, 0),
			slider('maskRight', 'Mask Right', 0, 100, 100),
			slider('maskBottom', 'Mask Bottom', 0, 100, 100),
		],
		callback: async (event) => {
			const o = event.options
			self.log('info', '[CHROMA] Adjust -> sending all fields')
			const ok = await self.sendProtocolFields(
				'chroma',
				{
					KeySource: Number(o.source),
					Similarity: Number(o.similarity),
					Smooth: Number(o.smooth),
					Spill: Number(o.spill),
					Opacity: Number(o.opacity),
					Brightness: Number(o.brightness),
					Contrast: Number(o.contrast),
					Saturation: Number(o.saturation),
					MaskEnable: Number(o.maskEnable),
					MaskLeft: Number(o.maskLeft),
					MaskTop: Number(o.maskTop),
					MaskRight: Number(o.maskRight),
					MaskBottom: Number(o.maskBottom),
				},
				'CHROMA Adjust',
			)
			if (!ok) self.log('warn', '[CHROMA] Adjust send failed')
		},
	}
	// Individual Chroma property actions
	const chromaProps: Array<{ id: string; field: string; label: string; min: number; max: number; def: number }> = [
		{ id: 'similarity', field: 'Similarity', label: 'Similarity', min: 0, max: 255, def: 50 },
		{ id: 'smooth', field: 'Smooth', label: 'Smooth', min: 0, max: 255, def: 0 },
		{ id: 'spill', field: 'Spill', label: 'Spill', min: 0, max: 255, def: 0 },
		{ id: 'opacity', field: 'Opacity', label: 'Opacity', min: 0, max: 128, def: 128 },
		{ id: 'brightness', field: 'Brightness', label: 'Brightness', min: 0, max: 100, def: 50 },
		{ id: 'contrast', field: 'Contrast', label: 'Contrast', min: 0, max: 100, def: 50 },
		{ id: 'saturation', field: 'Saturation', label: 'Saturation', min: 0, max: 100, def: 50 },
		{ id: 'maskTop', field: 'MaskTop', label: 'Mask Top', min: 0, max: 100, def: 0 },
		{ id: 'maskLeft', field: 'MaskLeft', label: 'Mask Left', min: 0, max: 100, def: 0 },
		{ id: 'maskRight', field: 'MaskRight', label: 'Mask Right', min: 0, max: 100, def: 100 },
		{ id: 'maskBottom', field: 'MaskBottom', label: 'Mask Bottom', min: 0, max: 100, def: 100 },
	]
	for (const p of chromaProps) {
		actions[`chroma_${p.id}_0605`] = {
			name: `CHROMA ${p.label}`,
			description: `Set CHROMA ${p.label}`,
			options: [slider('value', p.label, p.min, p.max, p.def)],
			callback: async (event) => {
				const v = Number(event.options.value)
				self.log('info', `[CHROMA] ${p.label} -> ${v}`)
				const ok = await self.sendProtocolField('chroma', p.field, v, `CHROMA ${p.label}`)
				if (!ok) self.log('warn', `[CHROMA] ${p.label} send failed`)
			},
		}
	}
	actions['chroma_source_0605'] = {
		name: 'CHROMA Source',
		description: 'Select CHROMA key source',
		options: [
			{
				type: 'dropdown',
				id: 'value',
				label: 'Source',
				choices: pipSourcesOf(self),
				default: defaultSourceId(pipSourcesOf(self)),
			},
		],
		callback: async (event) => {
			const srcMap = self.getProtocolFamilyInfo().pipSourceSetMap
			const v = Number(event.options.value)
			const sent = srcMap ? (srcMap[v] ?? v) : v
			self.log('info', `[CHROMA] Source -> ui=${v}, set=${sent}`)
			const ok = await self.sendProtocolField('chroma', 'KeySource', sent, 'CHROMA Source')
			if (!ok) self.log('warn', '[CHROMA] Source send failed')
		},
	}
	actions['chroma_mask_enable_0605'] = {
		name: 'CHROMA Mask Enable',
		description: 'Enable/disable CHROMA mask',
		options: [onoff('value', 'Mask Enable')],
		callback: async (event) => {
			const v = Number(event.options.value)
			self.log('info', `[CHROMA] Mask Enable -> ${v}`)
			const ok = await self.sendProtocolField('chroma', 'MaskEnable', v, 'CHROMA Mask Enable')
			if (!ok) self.log('warn', '[CHROMA] Mask Enable send failed')
		},
	}

	// ---- DSK (0x0031; status via 0x0020 Key_type=6) ----
	actions['dsk_status'] = {
		name: 'DSK Status',
		description: 'Set DSK status (PVW / PGM / PVW&PGM)',
		options: [
			{
				type: 'dropdown',
				id: 'status',
				label: 'Status',
				choices: [
					{ id: 1, label: 'PVW' },
					{ id: 2, label: 'PGM' },
					{ id: 3, label: 'PVW&PGM' },
				],
				default: 1,
			},
		],
		callback: async (event) => {
			const status = Number(event.options.status)
			if (status === 3) {
				self.log('info', '[DSK] PVW&PGM -> sending PVW then PGM (layer=6)')
				const ok1 = await self.sendProtocolFields('keyType', { KeyType: 6, KeyStatus: 1 }, 'DSK PVW')
				if (!ok1) self.log('warn', '[DSK] PVW send failed')
				await new Promise((r) => setTimeout(r, 80))
				const ok2 = await self.sendProtocolFields('keyType', { KeyType: 6, KeyStatus: 2 }, 'DSK PGM')
				if (!ok2) self.log('warn', '[DSK] PGM send failed')
				self.log('info', `[DSK] PVW&PGM done (PVW=${ok1}, PGM=${ok2})`)
			} else {
				const label = status === 2 ? 'PGM' : 'PVW'
				self.log('info', `[DSK] ${label} (layer=6, status=${status})`)
				const ok = await self.sendProtocolFields('keyType', { KeyType: 6, KeyStatus: status }, `DSK ${label}`)
				if (!ok) self.log('warn', `[DSK] ${label} send failed`)
			}
			self.schedule(() => void self.queryDskOnce(), 300)
		},
	}
	// 0605 DSK FillSource: the UI keeps the SDI1..HDMI6 / COLORBAR / BLACK order (ids 0~7) for preset
	// compatibility, but the device enumerates 0=BLACK, 1=COLORBAR, 2=SDI1, 3=SDI2, 4=SDI3,
	// 5=SDI4, 6=HDMI5, 7=HDMI6. Index = UI id, value = wire value.
	const dskFillSources = [
		{ id: 0, label: 'SDI 1' },
		{ id: 1, label: 'SDI 2' },
		{ id: 2, label: 'SDI 3' },
		{ id: 3, label: 'SDI 4' },
		{ id: 4, label: 'HDMI 5' },
		{ id: 5, label: 'HDMI 6' },
		{ id: 6, label: 'COLORBAR' },
		{ id: 7, label: 'BLACK' },
	]
	const dskFillSourceSetMap = [2, 3, 4, 5, 6, 7, 1, 0]
	actions['dsk_fill_source_0605'] = {
		name: 'DSK Fill Source',
		description: 'Select DSK fill source',
		options: [
			{
				type: 'dropdown',
				id: 'value',
				label: 'Fill Source',
				// 0-based ids; saved presets stay valid because the order is unchanged
				choices: dskFillSources,
				default: 0,
			},
		],
		callback: async (event) => {
			const uiValue = Number(event.options.value)
			if (!Number.isInteger(uiValue) || uiValue < 0 || uiValue >= dskFillSources.length) {
				self.log('warn', `[DSK] FillSource invalid UI value: ${uiValue}`)
				return
			}
			// Translate the UI id into the device enumeration (BLACK/COLORBAR are the first two on the wire)
			const sent = dskFillSourceSetMap[uiValue] ?? uiValue
			const report = self.getReportState('dsk')
			const values: Record<string, number> = { FillSource: sent }
			// Some 0605 firmware ignores single-field bitmask packets. Preserve the current
			// DSK values from 0x00F3 and send the complete parameter set when available.
			for (const field of [
				'KeySource',
				'Clip',
				'Gain',
				'Invert',
				'MaskEnable',
				'MaskLeft',
				'MaskTop',
				'MaskRight',
				'MaskBottom',
				'Shortcut',
			]) {
				const index = self.getReportFieldIndex('dsk', field)
				if (index >= 0 && report[index] !== undefined) values[field] = report[index]
			}
			self.log('info', `[DSK] FillSource -> ui=${uiValue}, set=${sent}`)
			const ok =
				Object.keys(values).length > 1
					? await self.sendProtocolFields('dsk', values, 'DSK Fill Source')
					: await self.sendProtocolField('dsk', 'FillSource', sent, 'DSK Fill Source')
			if (!ok) self.log('warn', '[DSK] FillSource send failed')
			self.schedule(() => void self.queryDskOnce(), 300)
		},
	}
	actions['dsk_key_source_0605'] = {
		name: 'DSK Key Source',
		description: 'Select DSK key source',
		options: [
			{
				type: 'dropdown',
				id: 'value',
				label: 'Key Source',
				choices: pipSourcesOf(self),
				default: defaultSourceId(pipSourcesOf(self)),
			},
		],
		callback: async (event) => {
			const srcMap = self.getProtocolFamilyInfo().pipSourceSetMap
			const v = Number(event.options.value)
			const sent = srcMap ? (srcMap[v] ?? v) : v
			self.log('info', `[DSK] KeySource -> ui=${v}, set=${sent}`)
			const ok = await self.sendProtocolField('dsk', 'KeySource', sent, 'DSK KeySource')
			if (!ok) self.log('warn', '[DSK] KeySource send failed')
		},
	}
	const dskProps: Array<{ id: string; field: string; label: string; min: number; max: number; def: number }> = [
		{ id: 'clip', field: 'Clip', label: 'Clip', min: 0, max: 100, def: 50 },
		{ id: 'gain', field: 'Gain', label: 'Gain', min: 0, max: 100, def: 50 },
		{ id: 'maskTop', field: 'MaskTop', label: 'Mask Top', min: 0, max: 100, def: 0 },
		{ id: 'maskLeft', field: 'MaskLeft', label: 'Mask Left', min: 0, max: 100, def: 0 },
		{ id: 'maskRight', field: 'MaskRight', label: 'Mask Right', min: 0, max: 100, def: 100 },
		{ id: 'maskBottom', field: 'MaskBottom', label: 'Mask Bottom', min: 0, max: 100, def: 100 },
	]
	for (const p of dskProps) {
		actions[`dsk_${p.id}_0605`] = {
			name: `DSK ${p.label}`,
			description: `Set DSK ${p.label}`,
			options: [slider('value', p.label, p.min, p.max, p.def)],
			callback: async (event) => {
				const v = Number(event.options.value)
				self.log('info', `[DSK] ${p.label} -> ${v}`)
				const ok = await self.sendProtocolField('dsk', p.field, v, `DSK ${p.label}`)
				if (!ok) self.log('warn', `[DSK] ${p.label} send failed`)
			},
		}
	}
	actions['dsk_invert_0605'] = {
		name: 'DSK Invert Key',
		description: 'Enable/disable DSK invert key',
		options: [onoff('value', 'Invert Key')],
		callback: async (event) => {
			const v = Number(event.options.value)
			self.log('info', `[DSK] Invert -> ${v}`)
			const ok = await self.sendProtocolField('dsk', 'Invert', v, 'DSK Invert')
			if (!ok) self.log('warn', '[DSK] Invert send failed')
		},
	}
	actions['dsk_mask_enable_0605'] = {
		name: 'DSK Mask Enable',
		description: 'Enable/disable DSK mask',
		options: [onoff('value', 'Mask Enable')],
		callback: async (event) => {
			const v = Number(event.options.value)
			self.log('info', `[DSK] Mask Enable -> ${v}`)
			const ok = await self.sendProtocolField('dsk', 'MaskEnable', v, 'DSK Mask Enable')
			if (!ok) self.log('warn', '[DSK] Mask Enable send failed')
		},
	}

	// ---- LOGO (0x0032; status via 0x0020 Key_type=7) ----
	actions['logo_status'] = {
		name: 'LOGO Status',
		description: 'Set LOGO status (PVW / PGM / PVW&PGM)',
		options: [
			{
				type: 'dropdown',
				id: 'status',
				label: 'Status',
				choices: [
					{ id: 1, label: 'PVW' },
					{ id: 2, label: 'PGM' },
					{ id: 3, label: 'PVW&PGM' },
				],
				default: 1,
			},
		],
		callback: async (event) => {
			const status = Number(event.options.status)
			if (status === 3) {
				self.log('info', '[LOGO] PVW&PGM -> sending PVW then PGM (layer=7)')
				const ok1 = await self.sendProtocolFields('keyType', { KeyType: 7, KeyStatus: 1 }, 'LOGO PVW')
				if (!ok1) self.log('warn', '[LOGO] PVW send failed')
				await new Promise((r) => setTimeout(r, 80))
				const ok2 = await self.sendProtocolFields('keyType', { KeyType: 7, KeyStatus: 2 }, 'LOGO PGM')
				if (!ok2) self.log('warn', '[LOGO] PGM send failed')
				self.log('info', `[LOGO] PVW&PGM done (PVW=${ok1}, PGM=${ok2})`)
			} else {
				const label = status === 2 ? 'PGM' : 'PVW'
				self.log('info', `[LOGO] ${label} (layer=7, status=${status})`)
				const ok = await self.sendProtocolFields('keyType', { KeyType: 7, KeyStatus: status }, `LOGO ${label}`)
				if (!ok) self.log('warn', `[LOGO] ${label} send failed`)
			}
			self.schedule(() => void self.queryDskOnce(), 300)
		},
	}
	const logoProps: Array<{ id: string; field: string; label: string; min: number; max: number; def: number }> = [
		{ id: 'posx', field: 'PosX', label: 'Position X', min: 0, max: 100, def: 50 },
		{ id: 'posy', field: 'PosY', label: 'Position Y', min: 0, max: 100, def: 50 },
		{ id: 'size', field: 'Size', label: 'Size', min: 5, max: 20, def: 10 },
		{ id: 'opacity', field: 'Opacity', label: 'Opacity', min: 0, max: 100, def: 100 },
	]
	for (const p of logoProps) {
		actions[`logo_${p.id}_0605`] = {
			name: `LOGO ${p.label}`,
			description: `Set LOGO ${p.label}`,
			options: [slider('value', p.label, p.min, p.max, p.def)],
			callback: async (event) => {
				const v = Number(event.options.value)
				self.log('info', `[LOGO] ${p.label} -> ${v}`)
				const ok = await self.sendProtocolField('logo', p.field, v, `LOGO ${p.label}`)
				if (!ok) self.log('warn', `[LOGO] ${p.label} send failed`)
			},
		}
	}

	// ---- Audio 0x0001: per-channel command. Doc 3.1.1 channel enum ----
	// PUBLIC=0, MASTER=1, EARPHONE=2, INPUT1~6=3~8, MIC1=0xF0, MIC2=0xF1, ALL=0xFF.
	// Each parameter only applies to certain channels, so one action per channel group
	// sends exactly the applicable fields (ch is always included in the same packet).
	const audioInChoices = Array.from({ length: 6 }, (_, i) => ({ id: 3 + i, label: `IN${i + 1}` }))
	const audioEarChoices = [
		{ id: 0, label: 'MASTER' },
		{ id: 1, label: 'SDI1' },
		{ id: 2, label: 'SDI2' },
		{ id: 3, label: 'SDI3' },
		{ id: 4, label: 'SDI4' },
		{ id: 5, label: 'HDMI5' },
		{ id: 6, label: 'HDMI6' },
		{ id: 0xf0, label: 'MIC1' },
		{ id: 0xf1, label: 'MIC2' },
	]

	actions['audio_master_0605'] = {
		name: 'Audio Master',
		description: 'Master enable / volume (0x0001 ch=MASTER, volume 0~72 = -60~+12 dB)',
		options: [onoff('enable', 'Enable', 1), slider('volume', 'Volume (dB)', -60, 12, 0)],
		callback: async (event) => {
			const o = event.options
			await self.sendProtocolFields(
				'audioChannel',
				{ Channel: 1, Enable: Number(o.enable), Volume: Number(o.volume) + 60 },
				'Audio Master',
			)
		},
	}

	actions['audio_in_0605'] = {
		name: 'Audio Input',
		description: 'Input channel enable / volume / AFV (0x0001 ch=INPUT1~6)',
		options: [
			{ type: 'dropdown', id: 'ch', label: 'Channel', choices: audioInChoices, default: 3 },
			onoff('enable', 'Enable', 1),
			slider('volume', 'Volume (dB)', -60, 12, 0),
			onoff('afv', 'AFV'),
		],
		callback: async (event) => {
			const o = event.options
			const ch = Number(o.ch)
			await self.sendProtocolFields(
				'audioChannel',
				{ Channel: ch, Enable: Number(o.enable), Volume: Number(o.volume) + 60, Afv: Number(o.afv) },
				`Audio IN${ch - 2}`,
			)
		},
	}

	actions['audio_mic_0605'] = {
		name: 'Audio MIC',
		description: 'MIC1/MIC2 enable / volume / line-in mode (0x0001 ch=MIC1|MIC2)',
		options: [
			{
				type: 'dropdown',
				id: 'ch',
				label: 'Channel',
				choices: [
					{ id: 0xf0, label: 'MIC1' },
					{ id: 0xf1, label: 'MIC2' },
				],
				default: 0xf0,
			},
			onoff('enable', 'Enable', 1),
			slider('volume', 'Volume (dB)', -60, 12, 0),
			{
				type: 'dropdown',
				id: 'line',
				label: 'Input Mode',
				choices: [
					{ id: 0, label: 'MIC' },
					{ id: 1, label: 'LINE' },
				],
				default: 0,
			},
		],
		callback: async (event) => {
			const o = event.options
			const ch = Number(o.ch)
			await self.sendProtocolFields(
				'audioChannel',
				{ Channel: ch, Enable: Number(o.enable), Volume: Number(o.volume) + 60, LineMode: Number(o.line) },
				ch === 0xf0 ? 'Audio MIC1' : 'Audio MIC2',
			)
		},
	}

	actions['audio_ear_0605'] = {
		name: 'Audio Earphone',
		description: 'Earphone enable / volume / source (0x0001 ch=EARPHONE)',
		options: [
			onoff('enable', 'Enable', 1),
			slider('volume', 'Volume (dB)', -60, 12, 0),
			{ type: 'dropdown', id: 'source', label: 'Source', choices: audioEarChoices, default: 0 },
		],
		callback: async (event) => {
			const o = event.options
			await self.sendProtocolFields(
				'audioChannel',
				{ Channel: 2, Enable: Number(o.enable), Volume: Number(o.volume) + 60, EarSource: Number(o.source) },
				'Audio Earphone',
			)
		},
	}

	actions['audio_all_afv_0605'] = {
		name: 'Audio All AFV',
		description: 'AFV for all input channels (0x0001 ch=ALL)',
		options: [onoff('afv', 'All AFV')],
		callback: async (event) => {
			await self.sendProtocolFields('audioChannel', { Channel: 0xff, Afv: Number(event.options.afv) }, 'Audio All AFV')
		},
	}

	actions['audio_delay_0605'] = {
		name: 'Audio Delay',
		description: 'Public channel audio delay (0x0001 ch=PUBLIC, 0~500 ms, step 5)',
		options: [slider('value', 'Delay', 0, 500, 0, 5)],
		callback: async (event) => {
			// Delay must be a multiple of 5 ms
			const d = Math.round(Number(event.options.value) / 5) * 5
			await self.sendProtocolFields('audioChannel', { Channel: 0, Delay: d }, 'Audio Delay')
		},
	}

	// ---- AUDIO Setting: per-channel independent buttons (0x0001) ----
	// Channel enum (doc 3.1.1): MASTER=1 EAR=2 SDI1~4=3~6 HDMI5~6=7~8 MIC1=0xF0 MIC2=0xF1.
	// AFV only exists on input channels; MIC adds LineMode, EAR adds EarSource.
	const audioChannels: Array<{ key: string; label: string; ch: number; afv: boolean; line?: boolean; src?: boolean }> =
		[
			{ key: 'master', label: 'MASTER', ch: 1, afv: false },
			{ key: 'mic1', label: 'MIC1', ch: 0xf0, afv: false },
			{ key: 'mic2', label: 'MIC2', ch: 0xf1, afv: false },
			{ key: 'sdi1', label: 'SDI1', ch: 3, afv: true },
			{ key: 'sdi2', label: 'SDI2', ch: 4, afv: true },
			{ key: 'sdi3', label: 'SDI3', ch: 5, afv: true },
			{ key: 'sdi4', label: 'SDI4', ch: 6, afv: true },
			{ key: 'hdmi5', label: 'HDMI5', ch: 7, afv: true },
			{ key: 'hdmi6', label: 'HDMI6', ch: 8, afv: true },
			{ key: 'ear', label: 'EAR', ch: 2, afv: false },
		]
	// 0x00F9 report field indices per channel (vol/en/afv/line/src/delay), used to preserve current values
	const audioChBase: Record<
		number,
		{ vol: number; en: number; afv?: number; line?: number; src?: number; delay?: number }
	> = {
		1: { vol: 0, en: 1, delay: 2 },
		0xf0: { vol: 3, en: 4, line: 5 },
		0xf1: { vol: 6, en: 7, line: 8 },
		3: { vol: 9, en: 10, afv: 11 },
		4: { vol: 12, en: 13, afv: 14 },
		5: { vol: 15, en: 16, afv: 17 },
		6: { vol: 18, en: 19, afv: 20 },
		7: { vol: 21, en: 22, afv: 23 },
		8: { vol: 24, en: 25, afv: 26 },
		2: { vol: 27, en: 28, src: 29 },
	}
	const audioChProp = (
		key: string,
		label: string,
		ch: number,
		suffix: string,
		field: string,
		opt: AdjustOption,
	): void => {
		const id = `audio_${key}_${suffix}_0605`
		const name = `Audio ${label} ${suffix.toUpperCase()}`
		actions[id] = {
			name,
			description: `Set ${label} ${field} (0x0001 ch=${ch})`,
			options: [opt],
			callback: async (event) => {
				// Volume UI is in dB (-60~12); the protocol expects 0~72 (dB + 60)
				const v = field === 'Volume' ? Number(event.options.value) + 60 : Number(event.options.value)
				// Send the whole channel (Enable+Volume+its extras) preserving current values from 0x00F9,
				// overriding only the target field; single-field packets are ignored by some firmware.
				const r = self.getReportState('audio')
				const b = audioChBase[ch]
				const cur = (i: number | undefined, def: number): number => (i !== undefined && r[i] !== undefined ? r[i] : def)
				const fields: Record<string, number> = { Channel: ch, Enable: cur(b?.en, 1), Volume: cur(b?.vol, 60) }
				if (b?.afv !== undefined) fields.Afv = cur(b.afv, 0)
				if (b?.line !== undefined) fields.LineMode = cur(b.line, 0)
				if (b?.src !== undefined) fields.EarSource = cur(b.src, 0)
				if (b?.delay !== undefined) fields.Delay = cur(b.delay, 0)
				fields[field] = v
				self.log('info', `[AUDIO] ${label} ${field} ch=${ch} -> ${v}`)
				const ok = await self.sendProtocolFields('audioChannel', fields, name)
				if (!ok) self.log('warn', `[AUDIO] ${name} send failed`)
			},
		}
	}
	for (const c of audioChannels) {
		audioChProp(c.key, c.label, c.ch, 'vol', 'Volume', slider('value', 'Volume (dB)', -60, 12, 0))
		audioChProp(c.key, c.label, c.ch, 'en', 'Enable', onoff('value', 'Enable', 1))
		if (c.afv) audioChProp(c.key, c.label, c.ch, 'afv', 'Afv', onoff('value', 'AFV'))
		if (c.line)
			audioChProp(c.key, c.label, c.ch, 'line', 'LineMode', {
				type: 'dropdown',
				id: 'value',
				label: 'Input Mode',
				choices: [
					{ id: 0, label: 'MIC' },
					{ id: 1, label: 'LINE' },
				],
				default: 0,
			})
		if (c.src)
			audioChProp(c.key, c.label, c.ch, 'src', 'EarSource', {
				type: 'dropdown',
				id: 'value',
				label: 'Source',
				choices: audioEarChoices,
				default: 0,
			})
	}
}

// ==================== Entry point ====================
export function UpdateActions(self: ModuleInstance): void {
	const actions: CompanionActionDefinitions = {}

	// Source selection (PGM1~N / PVW1~N + Pattern): counts follow the protocol family (0617=6 / H4K=4)
	const family = self.getProtocolFamilyInfo()
	const keys = family.keyMap
	const sourceChoices: Array<{ id: string; label: string }> = []
	keys.pgm.forEach((_, i) => sourceChoices.push({ id: `pgm${i + 1}`, label: `PGM${i + 1}` }))
	keys.pgmPattern.forEach((_, i) => sourceChoices.push({ id: `pgm_pattern${i + 1}`, label: `PGM PATTERN${i + 1}` }))
	keys.pvw.forEach((_, i) => sourceChoices.push({ id: `pvw${i + 1}`, label: `PVW${i + 1}` }))
	keys.pvwPattern.forEach((_, i) => sourceChoices.push({ id: `pvw_pattern${i + 1}`, label: `PVW PATTERN${i + 1}` }))
	actions['set_source'] = {
		name: 'Source (PGM / PVW)',
		description: keys.pgmPattern.length > 0 ? 'Select PGM/PVW source (with pattern)' : 'Select PGM/PVW source',
		options: [{ type: 'dropdown', id: 'source', label: 'Source', choices: sourceChoices, default: 'pgm1' }],
		callback: async (event) => {
			const id = String(event.options.source)
			const keyVal = resolveKeyId(self, id)
			if (keyVal === undefined) {
				self.log('warn', `Unknown source key: ${id}`)
				return
			}
			// 0605 only: PGM/PVW are dedicated source commands (0x0012 / 0x0013), not key presses.
			// keyMap.pgm / pvw / pgmPattern / pvwPattern hold the source numbers (1~4, F0/F1) for this.
			if (family.syncReports) {
				const cmdKey = id.startsWith('pgm') ? 'pgm' : 'pvw'
				const ok = await self.sendProtocolField(cmdKey, 'Source', keyVal, id.toUpperCase())
				if (!ok) self.log('warn', `Failed to set ${id} -> source ${keyVal}`)
				return
			}
			const success = await self.sendToDevice('KEY_PRESS', { keyVal })
			if (!success) {
				self.log('warn', `Failed to send source key ${keyVal}`)
			}
		},
	}

	// Key Type is read-only (0x0130): no 0x0030 write is needed, switching layers just presses the PIP/LUMA/CHROMA/DSK KEY / ON AIR keys

	// Stream 1/2: only 0605 uses dedicated 0x0052 platform switches.
	// Other products keep the original panel-key action unchanged.
	if (family.syncReports) {
		actions['switch_stream'] = {
			name: 'Toggle Stream',
			description: 'Toggle Stream 1 / 2',
			options: [
				{
					type: 'dropdown',
					id: 'value',
					label: 'Stream',
					choices: [
						{ id: 'stream1', label: 'Stream 1' },
						{ id: 'stream2', label: 'Stream 2' },
					],
					default: 'stream1',
				},
			],
			callback: async (event) => {
				const match = /^stream([1-2])$/.exec(String(event.options.value))
				if (!match) {
					self.log('warn', `Unknown Stream selection: ${String(event.options.value)}`)
					return
				}
				await self.toggleStream(Number(match[1]))
			},
		}
	} else if (family.hasStream && keys.stream.length > 0) {
		actions['switch_stream'] = {
			name: 'Switch Stream',
			description: 'Toggle Stream 1 / 2 / 3',
			options: [
				{
					type: 'dropdown',
					id: 'value',
					label: 'Stream',
					choices: keys.stream.map((_, i) => ({ id: `stream${i + 1}`, label: `Stream ${i + 1}` })),
					default: 'stream1',
				},
			],
			callback: async (event) => {
				const keyVal = resolveKeyId(self, event.options.value)
				if (keyVal !== undefined) await self.sendToDevice('KEY_PRESS', { keyVal })
			},
		}
	}

	// Switch: CUT / AUTO / FTB / MUTE. Only 0605 uses its dedicated Key_type command and hides MUTE.
	if (family.syncReports) {
		actions['switch_transition'] = {
			name: 'Switch CUT / AUTO / FTB',
			description: 'Press CUT / AUTO / FTB',
			options: [
				{
					type: 'dropdown',
					id: 'value',
					label: 'Key',
					choices: [
						{ id: 'cut', label: 'CUT' },
						{ id: 'auto', label: 'AUTO' },
						{ id: 'ftb', label: 'FTB' },
					],
					default: 'cut',
				},
			],
			callback: async (event) => {
				const id = String(event.options.value)
				// 0605: 0x0011 Key_type enum (1=Auto, 2=Cut, 3=FTB); no Mute on this product.
				const keyType = id === 'auto' ? 1 : id === 'cut' ? 2 : id === 'ftb' ? 3 : undefined
				if (keyType !== undefined) {
					await self.sendToDevice('KEY_PRESS', { keyVal: keyType }, { label: id.toUpperCase(), skipOptimistic: true })
				}
			},
		}
	} else {
		actions['switch_transition'] = {
			name: 'Switch CUT / AUTO / FTB / MUTE',
			description: 'Press CUT / AUTO / FTB / MUTE',
			options: [
				{
					type: 'dropdown',
					id: 'value',
					label: 'Key',
					choices: [
						{ id: 'cut', label: 'CUT' },
						{ id: 'auto', label: 'AUTO' },
						{ id: 'ftb', label: 'FTB' },
						{ id: 'mute', label: 'MUTE' },
					],
					default: 'cut',
				},
			],
			callback: async (event) => {
				const keyVal = resolveKeyId(self, event.options.value)
				if (keyVal !== undefined) await self.sendToDevice('KEY_PRESS', { keyVal })
			},
		}
	}

	// H4K: send the KEY / ON AIR key directly (0x0010 keytype) - equivalent to the device panel key.
	// The device reports its own 0x0130 (active key layer), so no 0x0030 write is needed.
	if (family.keyPressFormat === 'keytype') {
		actions['key_module_press'] = {
			name: 'Key Module Press (KEY / ON AIR)',
			description: 'Press the KEY or ON AIR key of PIP/LUMA/CHROMA/DSK directly',
			options: [
				{
					type: 'dropdown',
					id: 'value',
					label: 'Key',
					choices: [
						{ id: 'pip', label: 'PIP KEY' },
						{ id: 'pip_on_air', label: 'PIP ON AIR' },
						{ id: 'luma', label: 'LUMA KEY' },
						{ id: 'luma_on_air', label: 'LUMA ON AIR' },
						{ id: 'chroma', label: 'CHROMA KEY' },
						{ id: 'chroma_on_air', label: 'CHROMA ON AIR' },
						{ id: 'dsk', label: 'DSK KEY' },
						{ id: 'dsk_on_air', label: 'DSK ON AIR' },
					],
					default: 'pip',
				},
			],
			callback: async (event) => {
				const keyVal = resolveKeyId(self, event.options.value)
				if (keyVal === undefined) return
				await self.sendToDevice('KEY_PRESS', { keyVal })
				// Pressing a PIP/LUMA/CHROMA KEY/ON AIR key: re-query 0x0130 shortly after to calibrate the highlight
				const k = self.getProtocolFamilyInfo().keyMap
				const pipKeys = [k.pip, k.pipOnAir]
				const lumaKeys = [k.luma, k.lumaOnAir]
				const chromaKeys = [k.chroma, k.chromaOnAir]
				if (pipKeys.includes(keyVal)) self.markKeyTypeLocal(0)
				else if (lumaKeys.includes(keyVal)) self.markKeyTypeLocal(1)
				else if (chromaKeys.includes(keyVal)) self.markKeyTypeLocal(2)
			},
		}
	}

	// PIP1~N: layer count follows the protocol family (0617=3 / H4K=1)
	for (let n = 1; n <= family.pipCount; n++) {
		registerPipActions(self, actions, n, `pip${n}`)
	}

	// LUMA (0x0031)
	registerLumaActions(self, actions)

	// CHROMA (0x0032)
	registerChromaActions(self, actions)

	// DSK (0x0040)
	registerDskActions(self, actions)

	// LOGO (0x0041)
	registerLogoActions(self, actions)

	// TRANSITIONS (0x0020 / 0x0010)
	registerTransitionActions(self, actions)

	// AUDIO (0x0050)
	registerAudioActions(self, actions)

	// TBAR (0x0010)
	registerTbarActions(self, actions)

	// VS0605E (SHARK S6) specific commands; no-op on 0617 / H4K
	register0605Actions(self, actions)

	// Network scan (system)
	actions['scan_devices'] = {
		name: 'Scan Network for Devices',
		description: 'Discover devices on the local network via UDP broadcast',
		options: [],
		callback: async () => {
			const devices = await self.scanForDevices()
			self.log('info', `Scan complete - Found ${devices.length} device(s)`)
		},
	}

	// Device list maintenance (system): drop entries the last scan did not see.
	// The scan itself never clears the list (M4), so disconnected hardware would otherwise
	// stay in the Device dropdown forever. The active target is always kept.
	actions['clear_offline_devices'] = {
		name: 'Clear Offline Device History',
		description:
			'Remove devices that the last scan did not find from the Device dropdown. Online devices and the current target are kept. Run a scan first.',
		options: [],
		callback: async () => {
			const removed = self.clearOfflineDeviceHistory()
			self.log('info', `Clear offline device history - removed ${removed} entrie(s)`)
		},
	}

	// Filter by the current product profile: actions outside its feature set are not registered
	const profile = self.getDeviceProfile()
	for (const id of Object.keys(actions)) {
		if (!isIdEnabled(profile, id)) delete actions[id]
	}

	// Uniform wrapper: runs each action with its own flash key (L7: isolated per async context)
	for (const id of Object.keys(actions)) {
		const def = actions[id]
		if (!def) continue
		const orig = def.callback
		def.callback = async (event, context) => {
			return self.runWithFlashKey(flashKeyFor(id, event.options), event.controlId, async () => orig(event, context))
		}
	}

	self.setRegisteredActionIds(Object.keys(actions))
	self.setActionDefinitions(actions)
}
