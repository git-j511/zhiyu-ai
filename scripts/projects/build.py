from catalog import HERE, emit
import importlib
for name in sorted(HERE.glob('tasks_*.py')):
    importlib.import_module(name.stem)
emit()

