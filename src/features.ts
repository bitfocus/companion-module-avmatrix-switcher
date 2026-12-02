/**
 * AVM protocol feature registry (data driven).
 *
 * Based on "AVM UDP Communication Protocol V1.0.0 (PSV0617)":
 * - A set command's Data is Param_Vaild (4 bytes) + each field value
 * - A get command's Data is the field values concatenated (no Param_Vaild)
 * - Fields are listed in the NO.x order of the protocol doc; a field's byte offset is the sum of the preceding sizes
 *
 * Only simple on/off (0/1) fields are registered here, to auto-generate actions / feedbacks / presets.
 * Fields needing text input, IP, time or complex enums are intentionally omitted.
 *
 * Note: Param_Vaild is a 4-byte bitmask addressing NO.0~31 only, so fields with NO.>=32
 * (e.g. Audio MIC_EN=33, System IP_DHCP=33) are not supported yet.
 */

export interface ProtocolField {
	name: string
	size: number
}

export interface ProtocolCommand {
	/** Set command */
	set: number
	/** Query / report command */
	get: number
	/** Set-command field list (order = valid bit index) */
	fields: ProtocolField[]
	/**
	 * Field layout of query/report replies.
	 * Defaults to `fields`; H4K differs between GET and SET (e.g. luma GET 16B / SET 21B,
	 * audio GET 29B without Reset_All / SET 34B), so it must be declared explicitly.
	 */
	getFields?: ProtocolField[]
}

export const PROTOCOL_COMMANDS: Record<string, ProtocolCommand> = {
	// Transition set 0x0020 / get 0x0120
	transition: {
		set: 0x0020,
		get: 0x0120,
		fields: [
			{ name: 'Wipe1', size: 1 },
			{ name: 'Wipe2', size: 1 },
			{ name: 'Wipe3', size: 1 },
			{ name: 'Wipe4', size: 1 },
			{ name: 'Softness', size: 1 },
			{ name: 'Direction', size: 1 },
			{ name: 'Mix', size: 1 },
			{ name: 'DirColor', size: 3 },
			{ name: 'Speed1', size: 1 },
			{ name: 'Speed2', size: 1 },
			{ name: 'TBarABMode', size: 1 },
			{ name: 'TBarStatus', size: 1 },
		],
	},
	// LUMA set 0x0031 / get 0x0131
	luma: {
		set: 0x0031,
		get: 0x0131,
		fields: [
			{ name: 'Tie', size: 1 },
			{ name: 'Status', size: 1 },
			{ name: 'FillSource', size: 1 },
			{ name: 'KeySource', size: 1 },
			{ name: 'Size', size: 1 },
			{ name: 'PosX', size: 1 },
			{ name: 'PosY', size: 1 },
			{ name: 'Clip', size: 1 },
			{ name: 'Gain', size: 1 },
			{ name: 'Invert', size: 1 },
			{ name: 'MaskEnable', size: 1 },
			{ name: 'MaskLeft', size: 1 },
			{ name: 'MaskTop', size: 1 },
			{ name: 'MaskRight', size: 1 },
			{ name: 'MaskBottom', size: 1 },
			{ name: 'Reset', size: 1 },
		],
	},
	// CHROMA set 0x0032 / get 0x0132
	chroma: {
		set: 0x0032,
		get: 0x0132,
		fields: [
			{ name: 'Status', size: 1 },
			{ name: 'KeySource', size: 1 },
			{ name: 'KeyType', size: 1 },
			{ name: 'KeyColor', size: 3 },
			{ name: 'FetchPosX', size: 2 },
			{ name: 'FetchPosY', size: 2 },
			{ name: 'Size', size: 1 },
			{ name: 'PosX', size: 1 },
			{ name: 'PosY', size: 1 },
			{ name: 'Similarity', size: 1 },
			{ name: 'Smooth', size: 1 },
			{ name: 'Spill', size: 1 },
			{ name: 'Opacity', size: 1 },
			{ name: 'Brightness', size: 1 },
			{ name: 'Contrast', size: 1 },
			{ name: 'Saturation', size: 1 },
			{ name: 'MaskEnable', size: 1 },
			{ name: 'MaskLeft', size: 1 },
			{ name: 'MaskTop', size: 1 },
			{ name: 'MaskRight', size: 1 },
			{ name: 'MaskBottom', size: 1 },
			{ name: 'Reset', size: 1 },
		],
	},
	// PIP Border set 0x0036 / get 0x0136
	pipBorder: {
		set: 0x0036,
		get: 0x0136,
		fields: [
			{ name: 'Status', size: 1 },
			{ name: 'Color', size: 1 },
			{ name: 'Width', size: 1 },
		],
	},
	// PIP1 set 0x0033 / get 0x0133
	pip1: {
		set: 0x0033,
		get: 0x0133,
		fields: [
			{ name: 'Status', size: 1 },
			{ name: 'Source', size: 1 },
			{ name: 'Size', size: 1 },
			{ name: 'PosX', size: 1 },
			{ name: 'PosY', size: 1 },
			{ name: 'Reset', size: 1 },
		],
	},
	// PIP2 set 0x0034 / get 0x0134
	pip2: {
		set: 0x0034,
		get: 0x0134,
		fields: [
			{ name: 'Status', size: 1 },
			{ name: 'Source', size: 1 },
			{ name: 'Size', size: 1 },
			{ name: 'PosX', size: 1 },
			{ name: 'PosY', size: 1 },
			{ name: 'Reset', size: 1 },
		],
	},
	// PIP3 set 0x0035 / get 0x0135
	pip3: {
		set: 0x0035,
		get: 0x0135,
		fields: [
			{ name: 'Status', size: 1 },
			{ name: 'Source', size: 1 },
			{ name: 'Size', size: 1 },
			{ name: 'PosX', size: 1 },
			{ name: 'PosY', size: 1 },
			{ name: 'Reset', size: 1 },
		],
	},
	// DSK set 0x0040 / get 0x0140
	dsk: {
		set: 0x0040,
		get: 0x0140,
		fields: [
			{ name: 'Tie', size: 1 },
			{ name: 'Status', size: 1 },
			{ name: 'FillSource', size: 1 },
			{ name: 'KeySource', size: 1 },
			{ name: 'Clip', size: 1 },
			{ name: 'Gain', size: 1 },
			{ name: 'Invert', size: 1 },
			{ name: 'MaskEnable', size: 1 },
			{ name: 'MaskLeft', size: 1 },
			{ name: 'MaskTop', size: 1 },
			{ name: 'MaskRight', size: 1 },
			{ name: 'MaskBottom', size: 1 },
			{ name: 'Reset', size: 1 },
		],
	},
	// LOGO set 0x0041 / get 0x0141
	logo: {
		set: 0x0041,
		get: 0x0141,
		fields: [
			{ name: 'Status', size: 1 }, // 0
			{ name: 'Select', size: 1 }, // 1
			{ name: 'PosX', size: 1 }, // 2
			{ name: 'PosY', size: 1 }, // 3
			{ name: 'Size', size: 1 }, // 4
			{ name: 'Opacity', size: 1 }, // 5
			{ name: 'Reset', size: 1 }, // 6
		],
	},
	// Audio set 0x0050 / get 0x0150
	audio: {
		set: 0x0050,
		get: 0x0150,
		fields: [
			{ name: 'Mute', size: 1 },
			{ name: 'AllAfv', size: 1 },
			{ name: 'Reset', size: 1 },
			{ name: 'MasterEnable', size: 1 },
			{ name: 'MasterVolume', size: 1 },
			{ name: 'EarEnable', size: 1 },
			{ name: 'EarVolume', size: 1 },
			{ name: 'EarSource', size: 1 },
			{ name: 'In1Enable', size: 1 },
			{ name: 'In1Volume', size: 1 },
			{ name: 'In1Afv', size: 1 },
			{ name: 'In1Delay', size: 1 },
			{ name: 'In2Enable', size: 1 },
			{ name: 'In2Volume', size: 1 },
			{ name: 'In2Afv', size: 1 },
			{ name: 'In2Delay', size: 1 },
			{ name: 'In3Enable', size: 1 },
			{ name: 'In3Volume', size: 1 },
			{ name: 'In3Afv', size: 1 },
			{ name: 'In3Delay', size: 1 },
			{ name: 'In4Enable', size: 1 },
			{ name: 'In4Volume', size: 1 },
			{ name: 'In4Afv', size: 1 },
			{ name: 'In4Delay', size: 1 },
			{ name: 'In5Enable', size: 1 },
			{ name: 'In5Volume', size: 1 },
			{ name: 'In5Afv', size: 1 },
			{ name: 'In5Delay', size: 1 },
			{ name: 'In6Enable', size: 1 },
			{ name: 'In6Volume', size: 1 },
			{ name: 'In6Afv', size: 1 },
			{ name: 'In6Delay', size: 1 },
			{ name: 'MicXlrMode', size: 1 },
			{ name: 'Mic1Enable', size: 1 },
			{ name: 'Mic1Guitar', size: 1 },
			{ name: 'Mic1PreGain', size: 1 },
			{ name: 'Mic1Volume', size: 1 },
			{ name: 'Mic1Delay', size: 1 },
			{ name: 'Mic2Enable', size: 1 },
			{ name: 'Mic2Guitar', size: 1 },
			{ name: 'Mic2PreGain', size: 1 },
			{ name: 'Mic2Volume', size: 1 },
			{ name: 'Mic2Delay', size: 1 },
			{ name: 'XlrEnable', size: 1 },
			{ name: 'XlrVolume', size: 1 },
			{ name: 'XlrDelay', size: 1 },
			{ name: 'LineInEnable', size: 1 },
			{ name: 'LineInVolume', size: 1 },
			{ name: 'LineInDelay', size: 1 },
		],
	},
	// Output set 0x0090 / get 0x0190
	output: {
		set: 0x0090,
		get: 0x0190,
		fields: [
			{ name: 'SocHdmiOut1', size: 1 },
			{ name: 'SocSdiOut2', size: 1 },
			{ name: 'SocSdiOut3', size: 1 },
			{ name: 'SocStreamOut', size: 1 },
			{ name: 'SocLcdOut', size: 1 },
			{ name: 'SocUvcOut', size: 1 },
			{ name: 'FrameRateMode', size: 1 },
			{ name: 'FormatHdmiOut1', size: 1 },
			{ name: 'FormatSdiOut2', size: 1 },
			{ name: 'FormatSdiOut3', size: 1 },
			{ name: 'ColorSpace', size: 1 },
			{ name: 'Brightness', size: 1 },
			{ name: 'Contrast', size: 1 },
			{ name: 'Saturation', size: 1 },
			{ name: 'FtbMuteSpeed', size: 1 },
			{ name: 'FtbWithMute', size: 1 },
		],
	},
	// Codec set 0x00A0 / get 0x01A0
	codec: {
		set: 0x00a0,
		get: 0x01a0,
		fields: [
			{ name: 'Bitrate', size: 1 },
			{ name: 'RateControl', size: 1 },
			{ name: 'VideoEncoding', size: 1 },
			{ name: 'Res', size: 1 },
			{ name: 'Fps', size: 1 },
			{ name: 'IFrame', size: 2 },
			{ name: 'Volume', size: 1 },
			{ name: 'SamplingRate', size: 1 },
			{ name: 'AudioBitrate', size: 1 },
			{ name: 'Stream1Enable', size: 1 },
			{ name: 'Stream2Enable', size: 1 },
			{ name: 'Stream3Enable', size: 1 },
			{ name: 'RecordFillFormat', size: 1 },
			{ name: 'RecordOverwrite', size: 1 },
			{ name: 'RecordStorage', size: 1 },
			{ name: 'RecordFormat', size: 1 },
		],
	},
}

/**
 * H4K protocol family command table (SHARK H4K / SHARK H4K PLUS, Dev_Type 0x06 / 0x07 / 0x08).
 *
 * Based on "AVM H4K UDP Communication Protocol Structured Specification V1.0.1".
 * Note: VS0405E / VS0405EH (SHARK S5 / H5) do NOT use this table; they belong to avm-0617 like VS0617.
 *
 * - Same frame structure as 0617 (A55A / 29+n / A66A + 16-bit checksum)
 * - Difference: Param_Vaild of set commands is a bitmask (Bit0 = first field), while 0617 uses a field index;
 *   field names follow the 0617 naming so actions can be reused.
 * - No Codec (0x00A0) / Output (0x0090) commands, so there is no streaming feature.
 */
export const H4K_PROTOCOL_COMMANDS: Record<string, ProtocolCommand> = {
	// State report/query 0x0110 (PGM/PVW/WIPE/SPEED/FTB/Freeze/T-Bar)
	// The byte layout is parsed by ProtocolFamily.stateReport in main.ts; this field table is only used for queries and length checks
	state: {
		set: 0x0110,
		get: 0x0110,
		fields: [],
		getFields: [
			{ name: 'PGM', size: 1 },
			{ name: 'PVW', size: 1 },
			{ name: 'WipeMode', size: 1 },
			{ name: 'SpeedMode', size: 1 },
			{ name: 'FtbStatus', size: 1 },
			{ name: 'FreezeStatus', size: 1 },
			{ name: 'TBarPos', size: 1 },
			{ name: 'TBarVal', size: 2 },
		],
	},
	// Transition set 0x0020 / sync 0x0120
	transition: {
		set: 0x0020,
		get: 0x0120,
		fields: [
			{ name: 'Wipe1', size: 1 },
			{ name: 'Wipe2', size: 1 },
			{ name: 'Wipe3', size: 1 },
			{ name: 'Softness', size: 1 },
			{ name: 'Direction', size: 1 },
			{ name: 'Speed1', size: 1 },
			{ name: 'Speed2', size: 1 },
			{ name: 'TBarABMode', size: 1 },
			{ name: 'TBarStatus', size: 1 },
		],
	},
	// Luma Key set 0x0031 / query 0x0131 (SET 21B with Reset; GET 16B without Reset)
	luma: {
		set: 0x0031,
		get: 0x0131,
		fields: [
			{ name: 'Status', size: 1 },
			{ name: 'KeySource', size: 1 },
			{ name: 'Size', size: 1 },
			{ name: 'PosX', size: 1 },
			{ name: 'PosY', size: 1 },
			{ name: 'Tolerance', size: 1 },
			{ name: 'ToleranceMin', size: 1 },
			{ name: 'ToleranceMax', size: 1 },
			{ name: 'Clip', size: 1 },
			{ name: 'ClipMin', size: 1 },
			{ name: 'ClipMax', size: 1 },
			{ name: 'MaskEnable', size: 1 },
			{ name: 'MaskLeft', size: 1 },
			{ name: 'MaskTop', size: 1 },
			{ name: 'MaskRight', size: 1 },
			{ name: 'MaskBottom', size: 1 },
			{ name: 'Reset', size: 1 },
		],
		getFields: [
			{ name: 'Status', size: 1 },
			{ name: 'KeySource', size: 1 },
			{ name: 'Size', size: 1 },
			{ name: 'PosX', size: 1 },
			{ name: 'PosY', size: 1 },
			{ name: 'Tolerance', size: 1 },
			{ name: 'ToleranceMin', size: 1 },
			{ name: 'ToleranceMax', size: 1 },
			{ name: 'Clip', size: 1 },
			{ name: 'ClipMin', size: 1 },
			{ name: 'ClipMax', size: 1 },
			{ name: 'MaskEnable', size: 1 },
			{ name: 'MaskLeft', size: 1 },
			{ name: 'MaskTop', size: 1 },
			{ name: 'MaskRight', size: 1 },
			{ name: 'MaskBottom', size: 1 },
		],
	},
	// Chroma Key set 0x0032 / query 0x0132 (SET 37B with Reset; GET 32B without Reset)
	// Note: bit10/bit11 are Similarity/Smooth on 0617 and Tolerance/Softness in the H4K doc (same positions)
	chroma: {
		set: 0x0032,
		get: 0x0132,
		fields: [
			{ name: 'Status', size: 1 },
			{ name: 'KeySource', size: 1 },
			{ name: 'KeyType', size: 1 },
			{ name: 'KeyColor', size: 3 },
			{ name: 'FetchPosX', size: 2 },
			{ name: 'FetchPosY', size: 2 },
			{ name: 'Size', size: 1 },
			{ name: 'PosX', size: 1 },
			{ name: 'PosY', size: 1 },
			{ name: 'Angle', size: 1 },
			{ name: 'Tolerance', size: 1 },
			{ name: 'Softness', size: 1 },
			{ name: 'Clip', size: 1 },
			{ name: 'ClipMin', size: 1 },
			{ name: 'ClipMax', size: 1 },
			{ name: 'Correction', size: 1 },
			{ name: 'CorrectionVal', size: 1 },
			{ name: 'Brightness', size: 1 },
			{ name: 'Contrast', size: 1 },
			{ name: 'Saturation', size: 1 },
			{ name: 'ColorRed', size: 1 },
			{ name: 'ColorGreen', size: 1 },
			{ name: 'ColorBlue', size: 1 },
			{ name: 'MaskEnable', size: 1 },
			{ name: 'MaskLeft', size: 1 },
			{ name: 'MaskTop', size: 1 },
			{ name: 'MaskRight', size: 1 },
			{ name: 'MaskBottom', size: 1 },
			{ name: 'Reset', size: 1 },
		],
		getFields: [
			{ name: 'Status', size: 1 },
			{ name: 'KeySource', size: 1 },
			{ name: 'KeyType', size: 1 },
			{ name: 'KeyColor', size: 3 },
			{ name: 'FetchPosX', size: 2 },
			{ name: 'FetchPosY', size: 2 },
			{ name: 'Size', size: 1 },
			{ name: 'PosX', size: 1 },
			{ name: 'PosY', size: 1 },
			{ name: 'Angle', size: 1 },
			{ name: 'Tolerance', size: 1 },
			{ name: 'Softness', size: 1 },
			{ name: 'Clip', size: 1 },
			{ name: 'ClipMin', size: 1 },
			{ name: 'ClipMax', size: 1 },
			{ name: 'Correction', size: 1 },
			{ name: 'CorrectionVal', size: 1 },
			{ name: 'Brightness', size: 1 },
			{ name: 'Contrast', size: 1 },
			{ name: 'Saturation', size: 1 },
			{ name: 'ColorRed', size: 1 },
			{ name: 'ColorGreen', size: 1 },
			{ name: 'ColorBlue', size: 1 },
			{ name: 'MaskEnable', size: 1 },
			{ name: 'MaskLeft', size: 1 },
			{ name: 'MaskTop', size: 1 },
			{ name: 'MaskRight', size: 1 },
			{ name: 'MaskBottom', size: 1 },
		],
	},
	// PIP set 0x0033 / query 0x0133 (SET 13B with Reset; GET 8B without Reset)
	// H4K has a single PIP layer; the pip1 command key is reused so existing actions/feedbacks work
	pip1: {
		set: 0x0033,
		get: 0x0133,
		fields: [
			{ name: 'Status', size: 1 },
			{ name: 'Source', size: 1 },
			{ name: 'Size', size: 1 },
			{ name: 'PosX', size: 1 },
			{ name: 'PosY', size: 1 },
			{ name: 'Reset', size: 1 },
			{ name: 'BorderEnable', size: 1 },
			{ name: 'BorderColor', size: 1 },
			{ name: 'BorderWidth', size: 1 },
		],
		getFields: [
			{ name: 'Status', size: 1 },
			{ name: 'Source', size: 1 },
			{ name: 'Size', size: 1 },
			{ name: 'PosX', size: 1 },
			{ name: 'PosY', size: 1 },
			{ name: 'BorderEnable', size: 1 },
			{ name: 'BorderColor', size: 1 },
			{ name: 'BorderWidth', size: 1 },
		],
	},
	// DSK set 0x0034 / query 0x0134 (same layout as LUMA; SET 21B / GET 16B)
	// Note: DSK is 0x0040 on 0617
	dsk: {
		set: 0x0034,
		get: 0x0134,
		fields: [
			{ name: 'Status', size: 1 },
			{ name: 'KeySource', size: 1 },
			{ name: 'Size', size: 1 },
			{ name: 'PosX', size: 1 },
			{ name: 'PosY', size: 1 },
			{ name: 'Tolerance', size: 1 },
			{ name: 'ToleranceMin', size: 1 },
			{ name: 'ToleranceMax', size: 1 },
			{ name: 'Clip', size: 1 },
			{ name: 'ClipMin', size: 1 },
			{ name: 'ClipMax', size: 1 },
			{ name: 'MaskEnable', size: 1 },
			{ name: 'MaskLeft', size: 1 },
			{ name: 'MaskTop', size: 1 },
			{ name: 'MaskRight', size: 1 },
			{ name: 'MaskBottom', size: 1 },
			{ name: 'Reset', size: 1 },
		],
		getFields: [
			{ name: 'Status', size: 1 },
			{ name: 'KeySource', size: 1 },
			{ name: 'Size', size: 1 },
			{ name: 'PosX', size: 1 },
			{ name: 'PosY', size: 1 },
			{ name: 'Tolerance', size: 1 },
			{ name: 'ToleranceMin', size: 1 },
			{ name: 'ToleranceMax', size: 1 },
			{ name: 'Clip', size: 1 },
			{ name: 'ClipMin', size: 1 },
			{ name: 'ClipMax', size: 1 },
			{ name: 'MaskEnable', size: 1 },
			{ name: 'MaskLeft', size: 1 },
			{ name: 'MaskTop', size: 1 },
			{ name: 'MaskRight', size: 1 },
			{ name: 'MaskBottom', size: 1 },
		],
	},
	// Logo set 0x0040 / query 0x0140 (GET 5B: Status/Select/PosX/PosY/Logo_valid_pos)
	// Note: Logo is 0x0041 on 0617
	logo: {
		set: 0x0040,
		get: 0x0140,
		fields: [
			{ name: 'Status', size: 1 },
			{ name: 'Select', size: 1 },
			{ name: 'PosX', size: 1 },
			{ name: 'PosY', size: 1 },
			{ name: 'Reset', size: 1 },
		],
		getFields: [
			{ name: 'Status', size: 1 },
			{ name: 'Select', size: 1 },
			{ name: 'PosX', size: 1 },
			{ name: 'PosY', size: 1 },
			{ name: 'ValidPos', size: 1 },
		],
	},
	// Audio set 0x0050 / query 0x0150 (SET 34B with Reset_All; GET 29B without Reset_All)
	// 4 inputs + 2 MIC, no XLR / LineIn / Guitar / PreGain
	audio: {
		set: 0x0050,
		get: 0x0150,
		fields: [
			{ name: 'Mute', size: 1 },
			{ name: 'AllAfv', size: 1 },
			{ name: 'Reset', size: 1 },
			{ name: 'MasterEnable', size: 1 },
			{ name: 'MasterVolume', size: 1 },
			{ name: 'EarEnable', size: 1 },
			{ name: 'EarVolume', size: 1 },
			{ name: 'EarSource', size: 1 },
			{ name: 'In1Enable', size: 1 },
			{ name: 'In1Volume', size: 1 },
			{ name: 'In1Afv', size: 1 },
			{ name: 'In1Delay', size: 1 },
			{ name: 'In2Enable', size: 1 },
			{ name: 'In2Volume', size: 1 },
			{ name: 'In2Afv', size: 1 },
			{ name: 'In2Delay', size: 1 },
			{ name: 'In3Enable', size: 1 },
			{ name: 'In3Volume', size: 1 },
			{ name: 'In3Afv', size: 1 },
			{ name: 'In3Delay', size: 1 },
			{ name: 'In4Enable', size: 1 },
			{ name: 'In4Volume', size: 1 },
			{ name: 'In4Afv', size: 1 },
			{ name: 'In4Delay', size: 1 },
			{ name: 'Mic1Mode', size: 1 },
			{ name: 'Mic1Enable', size: 1 },
			{ name: 'Mic1Volume', size: 1 },
			{ name: 'Mic2Mode', size: 1 },
			{ name: 'Mic2Enable', size: 1 },
			{ name: 'Mic2Volume', size: 1 },
		],
		getFields: [
			{ name: 'Mute', size: 1 },
			{ name: 'AllAfv', size: 1 },
			{ name: 'MasterEnable', size: 1 },
			{ name: 'MasterVolume', size: 1 },
			{ name: 'EarEnable', size: 1 },
			{ name: 'EarVolume', size: 1 },
			{ name: 'EarSource', size: 1 },
			{ name: 'In1Enable', size: 1 },
			{ name: 'In1Volume', size: 1 },
			{ name: 'In1Afv', size: 1 },
			{ name: 'In1Delay', size: 1 },
			{ name: 'In2Enable', size: 1 },
			{ name: 'In2Volume', size: 1 },
			{ name: 'In2Afv', size: 1 },
			{ name: 'In2Delay', size: 1 },
			{ name: 'In3Enable', size: 1 },
			{ name: 'In3Volume', size: 1 },
			{ name: 'In3Afv', size: 1 },
			{ name: 'In3Delay', size: 1 },
			{ name: 'In4Enable', size: 1 },
			{ name: 'In4Volume', size: 1 },
			{ name: 'In4Afv', size: 1 },
			{ name: 'In4Delay', size: 1 },
			{ name: 'Mic1Mode', size: 1 },
			{ name: 'Mic1Enable', size: 1 },
			{ name: 'Mic1Volume', size: 1 },
			{ name: 'Mic2Mode', size: 1 },
			{ name: 'Mic2Enable', size: 1 },
			{ name: 'Mic2Volume', size: 1 },
		],
	},
	// Key Type: currently active key module (0=PIP / 1=Luma / 2=Chroma / 3=DSK) - read only
	// Only GET 0x0130 (1B) is used; layer switching presses the PIP/LUMA/CHROMA/DSK KEY / ON AIR keys (0x0010)
	// instead of writing 0x0030 (fields left empty to avoid generating set actions)
	keyType: {
		set: 0x0030,
		get: 0x0130,
		fields: [],
		getFields: [{ name: 'KeyType', size: 1 }],
	},
}

/**
 * VS0605E (SHARK S6) standalone protocol command table.
 *
 * Based on the vendor command set "AVM UDP Communication Protocol - VS0605E V1.1.1".
 *
 * Differences from 0617 / H4K -- this table shares NO object with them:
 * - Param_Vaild is a 4-byte bitmask and Data is the fixed full field layout,
 *   so the existing 'bitmask' ParamValidMode applies unchanged.
 * - Command codes are completely different: 0x0010 is transition SPEED (not key press),
 *   key press is 0x0011 (Key_type + Key_param), PGM/PVW sources are dedicated
 *   commands 0x0012 / 0x0013, and 0x0001 is per-channel AUDIO (not power on).
 * - Queries/reports use the aggregated sync commands 0x00F0~0x00FA (Data has no
 *   Param_Vaild). Several set commands share one sync code, so the report parser
 *   must split them by module -- see the TODO on ProtocolFamily.syncReports.
 * - 4 inputs, 2 PIP layers + POP, a single Wipe command carrying style/direction/softness.
 *
 * Field order and byte sizes follow the document exactly. Names reuse the existing
 * convention (Clip / Gain / Invert / MaskEnable / PosX ...) so actions can be trimmed
 * by capability instead of being rewritten.
 */
export const CCP_0605_PROTOCOL_COMMANDS: Record<string, ProtocolCommand> = {
	// Audio (per channel) set 0x0001 / sync 0x00F9
	// NOTE: 0x0001 is NOT power-on here; legacyPowerCommands must be false for this family.
	audioChannel: {
		set: 0x0001,
		get: 0x00f9,
		fields: [
			{ name: 'Channel', size: 1 },
			{ name: 'Enable', size: 1 },
			{ name: 'Volume', size: 1 }, // 0~72
			{ name: 'Afv', size: 1 },
			{ name: 'EarSource', size: 1 },
			{ name: 'Delay', size: 2 }, // 0~500
			{ name: 'LineMode', size: 1 }, // 0=MIC 1=LINE
			{ name: 'Source', size: 1 }, // 0=MIC2 1~4=IN1~4 5=RCA 6=MIC1
		],
	},
	// Transition speed set 0x0010 / sync 0x00F0
	speed: {
		set: 0x0010,
		get: 0x00f0,
		fields: [
			{ name: 'SpeedSel', size: 1 }, // 1=speed1 2=speed2
			{ name: 'SpeedVal', size: 1 }, // 1~100 (x0.1s)
		],
		// 0x00F0 carries only the speed value (1~80), not Speed_sel
		getFields: [{ name: 'SpeedVal', size: 1 }],
	},
	// Key press set 0x0011 (no sync code; state comes from 0x00FA)
	// Built by commandHandler.buildKeyPressKeyParamData, not by buildSetData.
	keyPress: {
		set: 0x0011,
		get: 0x00fa,
		fields: [
			{ name: 'KeyType', size: 1 }, // 1=Auto 2=Cut 3=FTB 4=Putter 5=Mute 6=RES 7=REC 8=STREAM
			{ name: 'KeyParam', size: 1 }, // Putter=0~100, otherwise 1
		],
	},
	// PGM source set 0x0012 (1~4=IN1~4, F0=Pattern1, F1=Pattern2)
	pgm: {
		set: 0x0012,
		get: 0x00fa,
		fields: [{ name: 'Source', size: 1 }],
	},
	// PVW source set 0x0013 (same enumeration as PGM)
	pvw: {
		set: 0x0013,
		get: 0x00fa,
		fields: [{ name: 'Source', size: 1 }],
	},
	// Still / freeze set 0x0014
	// Doc 3.1.6: 1=PGM (0401E only), 2=PVW. VS0605E supports PVW still ONLY, so always send 2.
	freeze: {
		set: 0x0014,
		get: 0x00fa,
		fields: [{ name: 'StillType', size: 1 }],
	},
	// Transition effect set 0x0015 / sync 0x00F0
	transitionEffect: {
		set: 0x0015,
		get: 0x00f0,
		fields: [{ name: 'Effect', size: 1 }], // 0=Wipe 1=Push 2=Mix 3=Graphic 4=Dip
	},
	// Wipe set 0x0016 / sync 0x00F0 (single command, no Wipe1~4 channels)
	// Style range 0~10 confirmed by the 0x00F0 report definition (wipe_style: 0-10).
	wipe: {
		set: 0x0016,
		get: 0x00f0,
		fields: [
			{ name: 'Style', size: 1 }, // 0=wipe_style1 ... 10
			{ name: 'Direction', size: 1 }, // 0=Normal 1=Reverse 2=Flip-Flop
			{ name: 'Softness', size: 1 }, // 0~100
		],
		// 0x00F0 order is style, softness, dir -- different from the SET order
		getFields: [
			{ name: 'Style', size: 1 },
			{ name: 'Softness', size: 1 },
			{ name: 'Direction', size: 1 },
		],
	},
	// Dip colour set 0x0017 / sync 0x00F0
	dipColor: {
		set: 0x0017,
		get: 0x00f0,
		fields: [
			{ name: 'ColorRed', size: 1 },
			{ name: 'ColorGreen', size: 1 },
			{ name: 'ColorBlue', size: 1 },
		],
	},
	// Key module status set 0x0020 / sync 0x00FA
	keyType: {
		set: 0x0020,
		get: 0x00fa,
		fields: [
			{ name: 'KeyType', size: 1 }, // 1=Luma 2=Chroma 3=PIP1 4=PIP2 5=POP 6=DSK 7=LOGO
			{ name: 'KeyStatus', size: 1 }, // 1=PVW 2=PGM
		],
	},
	// Luma Key set 0x0021 (no dedicated sync code; key state comes from 0x00FA)
	luma: {
		set: 0x0021,
		get: 0x00fa,
		fields: [
			{ name: 'FillSource', size: 1 },
			{ name: 'KeySource', size: 1 },
			{ name: 'Clip', size: 1 }, // 0~100
			{ name: 'Gain', size: 1 }, // 0~100
			{ name: 'Invert', size: 1 },
			{ name: 'MaskEnable', size: 1 },
			{ name: 'MaskLeft', size: 1 },
			{ name: 'MaskTop', size: 1 },
			{ name: 'MaskRight', size: 1 },
			{ name: 'MaskBottom', size: 1 },
			{ name: 'Shortcut', size: 1 }, // 0=PVW 1=PGM 2=Menu
			{ name: 'Reset', size: 1 },
		],
	},
	// Chroma Key set 0x0022 / sync 0x00F2
	// IMPORTANT (doc 3.1.12): the valid bitmask groups two composite fields --
	//   Bit2 = FetchX + FetchY (4 bytes total), Bit3 = FetchColor R+G+B (3 bytes total).
	// They must stay single entries here, otherwise every later bit index shifts by 3.
	// Composite values are packed big-endian: FetchPos = (x<<16)|y, FetchColor = (r<<16)|(g<<8)|b.
	chroma: {
		set: 0x0022,
		get: 0x00f2,
		fields: [
			{ name: 'KeySource', size: 1 }, // Bit0
			{ name: 'FetchType', size: 1 }, // Bit1: 0=Green 1=Blue 2=Custom 3=Fetch
			{ name: 'FetchPos', size: 4 }, // Bit2: FetchX(2, 0~1920) + FetchY(2, 0~1080)
			{ name: 'FetchColor', size: 3 }, // Bit3: R + G + B (0~255 each)
			{ name: 'Similarity', size: 1 }, // Bit4: 0~255
			{ name: 'Smooth', size: 1 }, // Bit5: 0~255
			{ name: 'Spill', size: 1 }, // Bit6: 0~255
			{ name: 'Opacity', size: 1 }, // Bit7: 0~128
			{ name: 'Brightness', size: 1 }, // Bit8
			{ name: 'Contrast', size: 1 }, // Bit9
			{ name: 'Saturation', size: 1 }, // Bit10
			{ name: 'MaskEnable', size: 1 }, // Bit11
			{ name: 'MaskLeft', size: 1 }, // Bit12
			{ name: 'MaskTop', size: 1 }, // Bit13
			{ name: 'MaskRight', size: 1 }, // Bit14
			{ name: 'MaskBottom', size: 1 }, // Bit15
			{ name: 'Shortcut', size: 1 }, // Bit16: 0=PVW 1=PGM 2=Menu
			{ name: 'Reset', size: 1 }, // Bit17
		],
		// 0x00F2 (20B): adds Status, splits Fetch_x/Fetch_y into 2+2, and has NO FetchColor
		getFields: [
			{ name: 'Status', size: 1 }, // 0=OFF 1=PVW 2=PGM 3=PVW&PGM
			{ name: 'KeySource', size: 1 },
			{ name: 'FetchType', size: 1 },
			{ name: 'FetchPosX', size: 2 },
			{ name: 'FetchPosY', size: 2 },
			{ name: 'Similarity', size: 1 },
			{ name: 'Smooth', size: 1 },
			{ name: 'Spill', size: 1 },
			{ name: 'Opacity', size: 1 },
			{ name: 'Brightness', size: 1 },
			{ name: 'Contrast', size: 1 },
			{ name: 'Saturation', size: 1 },
			{ name: 'MaskEnable', size: 1 },
			{ name: 'MaskLeft', size: 1 },
			{ name: 'MaskTop', size: 1 },
			{ name: 'MaskRight', size: 1 },
			{ name: 'MaskBottom', size: 1 },
			{ name: 'Shortcut', size: 1 },
		],
	},
	// PIP border set 0x0023 / sync 0x00F1
	pipBorder: {
		set: 0x0023,
		get: 0x00f1,
		fields: [
			{ name: 'Status', size: 1 },
			{ name: 'Color', size: 1 }, // 0=White 1=Red 2=Green 3=Blue 4=Black
			{ name: 'Width', size: 1 }, // 0~14
		],
	},
	// PIP1 set 0x0024 / sync 0x00F1
	pip1: {
		set: 0x0024,
		get: 0x00f1,
		fields: [
			{ name: 'Source', size: 1 }, // 0=BLACK 1=COLORBAR 2~5=IN1~4
			{ name: 'Size', size: 1 }, // 0=1/2 1=1/3 2=1/4
			{ name: 'PosX', size: 1 },
			{ name: 'PosY', size: 1 },
			{ name: 'Shortcut', size: 1 },
			{ name: 'Reset', size: 1 },
		],
		// 0x00F1 adds Status and drops Reset. NOTE: the reported source enumeration
		// (0=SDI1..7=BLACK) differs from the SET one (0=BLACK,1=COLORBAR,2~5=IN1~4).
		getFields: [
			{ name: 'Status', size: 1 }, // 0=OFF 1=PVW 2=PGM 3=PVW&PGM
			{ name: 'Source', size: 1 },
			{ name: 'Size', size: 1 },
			{ name: 'PosX', size: 1 },
			{ name: 'PosY', size: 1 },
			{ name: 'Shortcut', size: 1 },
		],
	},
	// PIP2 set 0x0025 / sync 0x00F1
	pip2: {
		set: 0x0025,
		get: 0x00f1,
		fields: [
			{ name: 'Source', size: 1 },
			{ name: 'Size', size: 1 },
			{ name: 'PosX', size: 1 },
			{ name: 'PosY', size: 1 },
			{ name: 'Shortcut', size: 1 },
			{ name: 'Reset', size: 1 },
		],
		getFields: [
			{ name: 'Status', size: 1 },
			{ name: 'Source', size: 1 },
			{ name: 'Size', size: 1 },
			{ name: 'PosX', size: 1 },
			{ name: 'PosY', size: 1 },
			{ name: 'Shortcut', size: 1 },
		],
	},
	// POP (picture outside picture) set 0x0026 / sync 0x00F1
	pop: {
		set: 0x0026,
		get: 0x00f1,
		fields: [
			{ name: 'Source1', size: 1 },
			{ name: 'Source2', size: 1 },
			{ name: 'Shortcut', size: 1 },
		],
		getFields: [
			{ name: 'Status', size: 1 },
			{ name: 'Source1', size: 1 },
			{ name: 'Source2', size: 1 },
			{ name: 'Shortcut', size: 1 },
		],
	},
	// Tie set 0x0030
	tie: {
		set: 0x0030,
		get: 0x00fa,
		fields: [{ name: 'Tie', size: 1 }],
	},
	// DSK set 0x0031 / sync 0x00F3
	// FillSource is SET field 0 and uses 1~6 = IN1~IN6 (same source enumeration as PGM/PVW),
	// not the PIP SET mapping. The 0x00F3 report puts Status in that position.
	// Keep the full SET layout so later Param_Vaild bit indices stay aligned.
	dsk: {
		set: 0x0031,
		get: 0x00f3,
		fields: [
			{ name: 'FillSource', size: 1 },
			{ name: 'KeySource', size: 1 },
			{ name: 'Clip', size: 1 },
			{ name: 'Gain', size: 1 },
			{ name: 'Invert', size: 1 },
			{ name: 'MaskEnable', size: 1 },
			{ name: 'MaskLeft', size: 1 },
			{ name: 'MaskTop', size: 1 },
			{ name: 'MaskRight', size: 1 },
			{ name: 'MaskBottom', size: 1 },
			{ name: 'Shortcut', size: 1 },
			{ name: 'Reset', size: 1 },
		],
		// 0x00F3 (11B): Status replaces FillSource/Tie, no Reset
		getFields: [
			{ name: 'Status', size: 1 }, // 0=OFF 1=PVW 2=PGM 3=PVW&PGM
			{ name: 'KeySource', size: 1 },
			{ name: 'Clip', size: 1 },
			{ name: 'Gain', size: 1 },
			{ name: 'Invert', size: 1 },
			{ name: 'MaskEnable', size: 1 },
			{ name: 'MaskLeft', size: 1 },
			{ name: 'MaskTop', size: 1 },
			{ name: 'MaskRight', size: 1 },
			{ name: 'MaskBottom', size: 1 },
			{ name: 'Shortcut', size: 1 },
		],
	},
	// LOGO set 0x0032 / sync 0x00F3 (no Select field: a single logo slot)
	logo: {
		set: 0x0032,
		get: 0x00f3,
		fields: [
			{ name: 'Size', size: 1 }, // 5~20
			{ name: 'PosX', size: 1 },
			{ name: 'PosY', size: 1 },
			{ name: 'Opacity', size: 1 },
			{ name: 'Shortcut', size: 1 },
			{ name: 'Reset', size: 1 },
		],
		// 0x00F3 order: status, posx, posy, size, opacity, shortcut (Size moves to 4th)
		getFields: [
			{ name: 'Status', size: 1 },
			{ name: 'PosX', size: 1 },
			{ name: 'PosY', size: 1 },
			{ name: 'Size', size: 1 },
			{ name: 'Opacity', size: 1 },
			{ name: 'Shortcut', size: 1 },
		],
	},
	// Multiview layout set 0x0040 / sync 0x00F4
	layout: {
		set: 0x0040,
		get: 0x00f4,
		fields: [{ name: 'Layout', size: 1 }], // 0=Horizontal 1=Vertical
	},
	// Audio meter set 0x0041 / sync 0x00F4
	audioMeter: {
		set: 0x0041,
		get: 0x00f4,
		fields: [
			{ name: 'Channel', size: 1 }, // 0=PGM 1=MIC 2~=INx FF=ALL
			{ name: 'Enable', size: 1 },
			{ name: 'Position', size: 1 }, // 0=Left 1=Right
			{ name: 'Opacity', size: 1 }, // 100/75/50/25
		],
		// 0x00F4 reports one enable byte per channel instead of a channel selector
		getFields: [
			{ name: 'AllEnable', size: 1 },
			{ name: 'In1Enable', size: 1 },
			{ name: 'In2Enable', size: 1 },
			{ name: 'In3Enable', size: 1 },
			{ name: 'In4Enable', size: 1 },
			{ name: 'In5Enable', size: 1 },
			{ name: 'In6Enable', size: 1 },
			{ name: 'PgmEnable', size: 1 },
			{ name: 'MicEnable', size: 1 },
			{ name: 'Position', size: 1 },
			{ name: 'Opacity', size: 1 },
		],
	},
	// Input info overlay set 0x0042 / sync 0x00F4
	inputInfo: {
		set: 0x0042,
		get: 0x00f4,
		fields: [{ name: 'Enable', size: 1 }],
	},
	// UMD switch set 0x0043 / sync 0x00F4
	umdSwitch: {
		set: 0x0043,
		get: 0x00f4,
		fields: [{ name: 'Enable', size: 1 }],
	},
	// UMD string set 0x0044 / sync 0x00F4
	umdString: {
		set: 0x0044,
		get: 0x00f4,
		fields: [
			{ name: 'Channel', size: 1 }, // 0=PGM 1=PVW 2=Ch1 3=Ch2 4=Ch3
			{ name: 'String', size: 6 }, // ASCII, zero padded
		],
	},
	// Multiview opacity set 0x0045 / sync 0x00F4
	mvOpacity: {
		set: 0x0045,
		get: 0x00f4,
		fields: [{ name: 'Opacity', size: 1 }], // 100/75/50/25
	},
	// Video encode set 0x0050 / sync 0x00F6
	videoEncode: {
		set: 0x0050,
		get: 0x00f6,
		fields: [
			{ name: 'Source', size: 1 },
			{ name: 'Bitrate', size: 1 }, // 0=2M ... 6=32M
			{ name: 'RateControl', size: 1 }, // 0=CBR 1=VBR
			{ name: 'VideoEncoding', size: 1 }, // 0=H264H 1=H264M 2=H264B 3=H265
			{ name: 'Res', size: 1 }, // 0=1920x1080 1=1280x720 2=720x480
			{ name: 'Fps', size: 1 }, // 0=24 1=25 2=30 3=50 4=60
			{ name: 'IFrame', size: 2 }, // 5~300
			{ name: 'Save', size: 1 },
		],
		// 0x00F6 (7B): no Source, no Save
		getFields: [
			{ name: 'Bitrate', size: 1 },
			{ name: 'RateControl', size: 1 },
			{ name: 'VideoEncoding', size: 1 },
			{ name: 'Res', size: 1 },
			{ name: 'Fps', size: 1 },
			{ name: 'IFrame', size: 2 },
		],
	},
	// Audio encode set 0x0051 / sync 0x00F6
	audioEncode: {
		set: 0x0051,
		get: 0x00f6,
		fields: [
			{ name: 'Source', size: 1 },
			{ name: 'Volume', size: 1 },
			{ name: 'SamplingRate', size: 1 }, // 0=44.1k 1=48k
			{ name: 'AudioBitrate', size: 1 }, // 0=64K 1=128K 2=256K 3=320K
			{ name: 'Save', size: 1 },
		],
		// 0x00F6 (3B): no Source, no Save
		getFields: [
			{ name: 'Volume', size: 1 },
			{ name: 'SamplingRate', size: 1 },
			{ name: 'AudioBitrate', size: 1 },
		],
	},
	// Stream set 0x0052 / sync 0x00F7
	stream: {
		set: 0x0052,
		get: 0x00f7,
		fields: [
			{ name: 'StreamMode', size: 1 }, // 0=LAN 1=USB
			{ name: 'StreamSel', size: 1 }, // 1~254=platform, FF=master switch
			{ name: 'StreamEnable', size: 1 },
		],
		// 0x00F7 (5B): master switch + three platform enables instead of a selector
		getFields: [
			{ name: 'StreamMode', size: 1 },
			{ name: 'StreamAllEn', size: 1 },
			{ name: 'Platform1En', size: 1 },
			{ name: 'Platform2En', size: 1 },
			{ name: 'Platform3En', size: 1 },
		],
	},
	// Record set 0x0053 / sync 0x00F7
	record: {
		set: 0x0053,
		get: 0x00f7,
		fields: [
			{ name: 'RecordFormat', size: 1 }, // 0=TS 1=MP4
			{ name: 'RecordOverwrite', size: 1 },
			{ name: 'RecordStorage', size: 1 }, // 0=SD 1=USB
			{ name: 'Format', size: 1 }, // 0=SD 1=USB (format target)
			{ name: 'Save', size: 1 },
		],
		// 0x00F7 (4B): no Save
		getFields: [
			{ name: 'RecordFormat', size: 1 },
			{ name: 'RecordOverwrite', size: 1 },
			{ name: 'RecordStorage', size: 1 },
			{ name: 'Format', size: 1 },
		],
	},
	// Overlay set 0x0054 / sync 0x00F7
	overlay: {
		set: 0x0054,
		get: 0x00f7,
		fields: [
			{ name: 'Image', size: 1 },
			{ name: 'Text', size: 1 },
		],
	},
	// Output port routing set 0x0080 / sync 0x00F5
	portSelect: {
		set: 0x0080,
		get: 0x00f5,
		fields: [
			{ name: 'AuxPort', size: 1 }, // 0=PGM 1=PVW 2=COLORBAR 3=MultiView 4~=Chx
			{ name: 'PgmPort', size: 1 },
			{ name: 'UsbPort', size: 1 },
		],
		// 0x00F5 reports only AUX soc (1B)
		getFields: [{ name: 'AuxPort', size: 1 }],
	},
	// Output format / colour set 0x0081 / sync 0x00F5
	outputFormat: {
		set: 0x0081,
		get: 0x00f5,
		fields: [
			{ name: 'Mode', size: 1 }, // 0=Integer 1=Decimal
			{ name: 'Format', size: 1 },
			{ name: 'ColorSpace', size: 1 }, // 0=RGB Full 1=RGB Limit 2=YUV
			{ name: 'Brightness', size: 1 },
			{ name: 'Contrast', size: 1 },
			{ name: 'Saturation', size: 1 },
		],
		getFields: [
			{ name: 'Mode', size: 1 },
			{ name: 'Format', size: 1 },
			{ name: 'ColorSpace', size: 1 },
			{ name: 'Brightness', size: 1 },
			{ name: 'Contrast', size: 1 },
			{ name: 'Saturation', size: 1 },
		],
	},
	// FTB set 0x0082 / sync 0x00F5
	ftb: {
		set: 0x0082,
		get: 0x00f5,
		fields: [
			{ name: 'FtbMuteSpeed', size: 1 }, // 0~30 (displayed 0.0~3.0)
			{ name: 'FtbWithMute', size: 1 },
		],
	},
	// System set 0x0091 / sync 0x00F8
	system: {
		set: 0x0091,
		get: 0x00f8,
		fields: [
			{ name: 'Language', size: 1 }, // 0=EN 1=CN 2=KR 3=PT 4=AR
			{ name: 'Fan', size: 1 }, // 0=off 1~100=manual 101=auto
			{ name: 'SystemReset', size: 1 },
			{ name: 'Joystick', size: 1 },
			{ name: 'In4Soc', size: 1 }, // 0=HDMI4 1=DP4
		],
		// 0x00F8 (2B): only language + fan; the 50-byte version block is skipped
		getFields: [
			{ name: 'Language', size: 1 },
			{ name: 'Fan', size: 1 },
		],
	},
	// Time set 0x0092 / sync 0x00F8
	time: {
		set: 0x0092,
		get: 0x00f8,
		fields: [
			{ name: 'Year', size: 2 },
			{ name: 'Month', size: 1 },
			{ name: 'Day', size: 1 },
			{ name: 'Hour', size: 1 },
			{ name: 'Minute', size: 1 },
			{ name: 'Format', size: 1 }, // 0=12H 1=24H
		],
	},
	// Network set 0x0093 / sync 0x00F8
	network: {
		set: 0x0093,
		get: 0x00f8,
		fields: [
			{ name: 'Dhcp', size: 1 },
			{ name: 'Ip', size: 4 },
			{ name: 'NetMask', size: 4 },
			{ name: 'Gateway', size: 4 },
		],
	},
	// Audio full snapshot, sync 0x00F9 (32B) -- read only.
	// SET is per-channel (audioChannel 0x0001, 9B); the report is a flat all-channel
	// snapshot, so it needs its own command key and layout.
	audio: {
		set: 0x0001,
		get: 0x00f9,
		fields: [],
		getFields: [
			{ name: 'MasterVolume', size: 1 }, // 0~72 (-60~12)
			{ name: 'MasterEnable', size: 1 },
			{ name: 'MasterDelay', size: 2 }, // 0~500
			{ name: 'Mic1Volume', size: 1 },
			{ name: 'Mic1Enable', size: 1 },
			{ name: 'Mic1Line', size: 1 }, // 0=MIC IN 1=LINE IN
			{ name: 'Mic2Volume', size: 1 },
			{ name: 'Mic2Enable', size: 1 },
			{ name: 'Mic2Line', size: 1 }, // doc: 0=LINE IN 1=MIC IN (inverted vs MIC1)
			{ name: 'In1Volume', size: 1 },
			{ name: 'In1Enable', size: 1 },
			{ name: 'In1Afv', size: 1 },
			{ name: 'In2Volume', size: 1 },
			{ name: 'In2Enable', size: 1 },
			{ name: 'In2Afv', size: 1 },
			{ name: 'In3Volume', size: 1 },
			{ name: 'In3Enable', size: 1 },
			{ name: 'In3Afv', size: 1 },
			{ name: 'In4Volume', size: 1 },
			{ name: 'In4Enable', size: 1 },
			{ name: 'In4Afv', size: 1 },
			{ name: 'In5Volume', size: 1 }, // HDMI5
			{ name: 'In5Enable', size: 1 },
			{ name: 'In5Afv', size: 1 },
			{ name: 'In6Volume', size: 1 }, // HDMI6
			{ name: 'In6Enable', size: 1 },
			{ name: 'In6Afv', size: 1 },
			{ name: 'EarVolume', size: 1 },
			{ name: 'EarEnable', size: 1 },
			{ name: 'EarSource', size: 1 }, // 0=MASTER 1~6=SDI1..HDMI6 7=MIC1 8=MIC2
			{ name: 'AllAfv', size: 1 },
		],
	},
	// Key snapshot, sync 0x00FA (5B) -- read only.
	// KEY_PGM / KEY_PVW use 1~7 with 7=pattern, which differs from the SET enumeration
	// (1~4 = IN1~4, 0xF0/0xF1 = Pattern1/2); the mapping is done when syncing state.
	keyState: {
		set: 0x00fa,
		get: 0x00fa,
		fields: [],
		getFields: [
			{ name: 'KeyPgm', size: 1 },
			{ name: 'KeyPvw', size: 1 },
			{ name: 'FtbStatus', size: 1 },
			{ name: 'StillStatus', size: 1 },
			{ name: 'RecordStatus', size: 1 },
		],
	},
}

function writeFieldValue(buf: Buffer, offset: number, size: number, value: number): void {
	switch (size) {
		case 1:
			buf.writeUInt8(value & 0xff, offset)
			break
		case 2:
			buf.writeUInt16BE(value & 0xffff, offset)
			break
		case 3:
			buf.writeUInt8((value >>> 16) & 0xff, offset)
			buf.writeUInt8((value >>> 8) & 0xff, offset + 1)
			buf.writeUInt8(value & 0xff, offset + 2)
			break
		case 4:
			buf.writeUInt32BE(value >>> 0, offset)
			break
		default:
			break
	}
}

/**
 * Param_Vaild encoding used by set commands.
 * - index  : write the field index (0617 / PSV0617)
 * - bitmask: write 1<<index (H4K / 0405 family)
 */
export type ParamValidMode = 'index' | 'bitmask'

/**
 * Build the Data of a set command:
 * - index mode (0617): Param_Vaild(4) = field index + that field's value
 * - bitmask mode (H4K): Param_Vaild(4) = 1<<index, and Data is sent in the fixed field layout
 *   with every field value (0 for untouched fields), otherwise the device reads the value at the wrong offset.
 */
export function buildSetData(
	cmd: ProtocolCommand,
	fieldIndex: number,
	value: number,
	paramValidMode: ParamValidMode = 'index',
): Buffer {
	const field = cmd.fields[fieldIndex]
	if (!field) return Buffer.alloc(0)

	if (paramValidMode === 'bitmask') {
		const totalSize = cmd.fields.reduce((sum, f) => sum + f.size, 0)
		const data = Buffer.alloc(4 + totalSize)
		data.writeUInt32BE((1 << fieldIndex) >>> 0, 0)
		let offset = 4
		for (let i = 0; i < cmd.fields.length; i++) {
			const f = cmd.fields[i]
			writeFieldValue(data, offset, f.size, i === fieldIndex ? value : 0)
			offset += f.size
		}
		return data
	}

	const data = Buffer.alloc(4 + field.size)
	data.writeUInt32BE(fieldIndex >>> 0, 0)
	writeFieldValue(data, 4, field.size, value)
	return data
}

/**
 * Build the Data of a set command that updates SEVERAL fields in one packet.
 *
 * Needed by 0605, where some commands are only meaningful as a pair -- e.g. 0x0020
 * Key_type + Key_status: sending them separately would first apply Key_status with
 * Key_type=0 (invalid) and then Key_type with Key_status=0. Both bits must be set together.
 *
 * Only the bitmask layout supports this (the index layout addresses exactly one field).
 * Fields absent from `values` keep 0 and their valid bit stays clear, exactly like
 * buildSetData does for untouched fields.
 */
export function buildSetDataMulti(
	cmd: ProtocolCommand,
	values: Record<string, number>,
	paramValidMode: ParamValidMode = 'bitmask',
): Buffer {
	if (paramValidMode !== 'bitmask') return Buffer.alloc(0)

	const totalSize = cmd.fields.reduce((sum, f) => sum + f.size, 0)
	const data = Buffer.alloc(4 + totalSize)
	let valid = 0
	let offset = 4
	for (let i = 0; i < cmd.fields.length; i++) {
		const f = cmd.fields[i]
		const v = values[f.name]
		if (v !== undefined) {
			valid |= 1 << i
			writeFieldValue(data, offset, f.size, v)
		}
		offset += f.size
	}
	if (valid === 0) return Buffer.alloc(0)
	data.writeUInt32BE(valid >>> 0, 0)
	return data
}
