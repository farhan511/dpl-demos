extends Node2D
## Planted problems: a data file the Windows preset does not export,
## a translation key no table defines, and a deprecated TileMap.

var map: TileMap


func _ready() -> void:
	var levels := FileAccess.get_file_as_string("res://data/levels.txt")
	print(tr("TITLE"), tr("START"), tr("CREDITS"), levels)
	GameState.lives = 3
