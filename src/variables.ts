import type { ModuleInstance } from './main.js'

export function UpdateVariableDefinitions(self: ModuleInstance): void {
	// 0605 has no T-Bar; omit its variable
	const hasTBar = !self.getProtocolFamilyInfo().syncReports
	self.setVariableDefinitions([
		{ variableId: 'device_model', name: 'Device model' },
		{ variableId: 'device_ip', name: 'Device IP address and port' },
		{ variableId: 'connection_status', name: 'Connection status' },
		{ variableId: 'pgm_source', name: 'PGM source (label)' },
		{ variableId: 'pvw_source', name: 'PVW source (label)' },
		{ variableId: 'pgm_value', name: 'PGM reported value (1-8)' },
		{ variableId: 'pvw_value', name: 'PVW reported value (1-8)' },
		{ variableId: 'wipe_mode', name: 'WIPE mode (1-6)' },
		{ variableId: 'wipe_label', name: 'WIPE mode (label)' },
		// Per-wipe style values (read back from 0x0120; 3 wipes on H4K, 4 on 0617)
		{ variableId: 'wipe1_style', name: 'WIPE1 style value' },
		{ variableId: 'wipe1_style_label', name: 'WIPE1 style (label)' },
		{ variableId: 'wipe2_style', name: 'WIPE2 style value' },
		{ variableId: 'wipe2_style_label', name: 'WIPE2 style (label)' },
		{ variableId: 'wipe3_style', name: 'WIPE3 style value' },
		{ variableId: 'wipe3_style_label', name: 'WIPE3 style (label)' },
		{ variableId: 'wipe4_style', name: 'WIPE4 style value' },
		{ variableId: 'wipe4_style_label', name: 'WIPE4 style (label)' },
		{ variableId: 'speed_mode', name: 'SPEED mode (1-2)' },
		{ variableId: 'ftb_state', name: 'FTB state (OFF/ON)' },
		{ variableId: 'freeze_state', name: 'Freeze state (OFF/ON)' },
		...(hasTBar ? [{ variableId: 'tbar_value', name: 'T-Bar current value (0-500)' }] : []),
		// Active key module (0x0130, H4K only): 0=PIP / 1=Luma / 2=Chroma / 3=DSK
		{ variableId: 'key_type', name: 'Active key module value (0-3, H4K)' },
		{ variableId: 'key_type_label', name: 'Active key module (PIP/LUMA/CHROMA/DSK)' },
		{ variableId: 'last_action', name: 'Last executed action key' },
	])
}
