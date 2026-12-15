extends Node2D
# Planted: Godot 3 code left in the project.

export var speed = 80


func _ready():
	var offset = rand_range(-10, 10)
	position.x += offset
