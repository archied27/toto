import re
from typing import Iterable

from app.db.manager import DBManager
from app.db.migrations import run_core_migrations


FOLDER_ID_RE = re.compile(r"^[a-z][a-z0-9]*(?:[-_][a-z0-9]+)*$")
PLUGIN_ID_RE = re.compile(r"^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$")

DEFAULT_FOLDERS = [
    ("productivity", "Productivity", "check-circle", 0),
    ("entertainment", "Entertainment", "music", 1),
    ("environment", "Environment", "cloud", 2),
]

DEFAULT_PLACEMENTS = [
    ("productivity", "tasks", 0),
    ("productivity", "habits", 1),
    ("productivity", "calendar", 2),
    ("entertainment", "spotify", 0),
    ("entertainment", "media", 1),
    ("environment", "weather", 0),
]


class LibraryNotFoundError(ValueError):
    pass


class LibraryConflictError(ValueError):
    pass


class LibraryValidationError(ValueError):
    pass


class LibraryService:
    def __init__(self, db: DBManager, plugin_manager=None):
        self.db = db
        self.plugin_manager = plugin_manager

    async def setup(self) -> None:
        await run_core_migrations(self.db)
        await self.seed_defaults()

    async def seed_defaults(self) -> None:
        existing = await self.db.fetch_one(
            "SELECT 1 FROM library_folders LIMIT 1",
        )
        if existing:
            return

        for folder_id, name, icon, position in DEFAULT_FOLDERS:
            await self.db.execute(
                """INSERT INTO library_folders(id, name, icon, position)
                   VALUES (?, ?, ?, ?)""",
                [folder_id, name, icon, position],
            )

        eligible = set(self._eligible_plugin_ids())
        for folder_id, plugin_id, position in DEFAULT_PLACEMENTS:
            if plugin_id not in eligible:
                continue
            await self.db.execute(
                """INSERT OR IGNORE INTO library_plugin_placements
                   (folder_id, plugin_id, position)
                   VALUES (?, ?, ?)""",
                [folder_id, plugin_id, position],
            )

    def _eligible_plugin_ids(self) -> Iterable[str]:
        if self.plugin_manager is None:
            return (
                "tasks",
                "weather",
                "media",
                "habits",
                "calendar",
                "spotify",
            )
        return [
            status["id"]
            for status in self.plugin_manager.get_all_status()
            if status["status"] in {"active", "degraded"}
            and status["navigation"]["enabled"]
        ]

    def _validate_folder_id(self, folder_id: str) -> None:
        if not FOLDER_ID_RE.fullmatch(folder_id):
            raise LibraryValidationError("Invalid folder ID")

    def _validate_plugin_id(self, plugin_id: str) -> None:
        if not PLUGIN_ID_RE.fullmatch(plugin_id):
            raise LibraryValidationError("Invalid plugin ID")
        if plugin_id not in set(self._eligible_plugin_ids()):
            raise LibraryValidationError(
                f"Plugin '{plugin_id}' is unavailable or not navigable"
            )

    def _validate_plugin_id_shape(self, plugin_id: str) -> None:
        if not PLUGIN_ID_RE.fullmatch(plugin_id):
            raise LibraryValidationError("Invalid plugin ID")

    async def list_folders(self) -> list[dict]:
        rows = await self.db.fetch_all(
            """SELECT f.id, f.name, f.icon, f.position, f.created_at, f.updated_at,
                      COUNT(p.plugin_id) AS plugin_count
               FROM library_folders f
               LEFT JOIN library_plugin_placements p ON p.folder_id = f.id
               GROUP BY f.id
               ORDER BY f.position ASC, f.created_at ASC"""
        )
        return [dict(row) for row in rows]

    async def get_folder(self, folder_id: str) -> dict:
        self._validate_folder_id(folder_id)
        row = await self.db.fetch_one(
            "SELECT id, name, icon, position, created_at, updated_at FROM library_folders WHERE id = ?",
            [folder_id],
        )
        if not row:
            raise LibraryNotFoundError("Folder not found")
        return dict(row)

    async def create_folder(self, folder_id: str, name: str, icon: str = "folder") -> dict:
        self._validate_folder_id(folder_id)
        name = name.strip()
        if not name:
            raise LibraryValidationError("Folder name cannot be empty")
        existing = await self.db.fetch_one(
            "SELECT 1 FROM library_folders WHERE id = ?",
            [folder_id],
        )
        if existing:
            raise LibraryConflictError("A folder with this ID already exists")
        row = await self.db.fetch_one(
            "SELECT COALESCE(MAX(position) + 1, 0) AS position FROM library_folders",
        )
        position = row["position"] if row else 0
        await self.db.execute(
            "INSERT INTO library_folders(id, name, icon, position) VALUES (?, ?, ?, ?)",
            [folder_id, name, icon.strip() or "folder", position],
        )
        return await self.get_folder(folder_id)

    async def update_folder(
        self,
        folder_id: str,
        name: str | None = None,
        icon: str | None = None,
    ) -> dict:
        folder = await self.get_folder(folder_id)
        updates: list[str] = []
        params: list = []
        if name is not None:
            name = name.strip()
            if not name:
                raise LibraryValidationError("Folder name cannot be empty")
            updates.append("name = ?")
            params.append(name)
        if icon is not None:
            icon = icon.strip()
            if not icon:
                raise LibraryValidationError("Folder icon cannot be empty")
            updates.append("icon = ?")
            params.append(icon)
        if not updates:
            return folder
        updates.append("updated_at = CURRENT_TIMESTAMP")
        params.append(folder_id)
        await self.db.execute(
            f"UPDATE library_folders SET {', '.join(updates)} WHERE id = ?",
            params,
        )
        return await self.get_folder(folder_id)

    async def reorder_folders(self, folder_ids: list[str]) -> list[dict]:
        existing = await self.db.fetch_all("SELECT id FROM library_folders")
        existing_ids = {row["id"] for row in existing}
        requested = set(folder_ids)
        if requested != existing_ids or len(folder_ids) != len(existing_ids):
            raise LibraryValidationError(
                "folder_ids must contain every existing folder exactly once"
            )
        for position, folder_id in enumerate(folder_ids):
            await self.db.execute(
                "UPDATE library_folders SET position = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?",
                [position, folder_id],
            )
        return await self.list_folders()

    async def delete_folder(self, folder_id: str) -> None:
        folder = await self.get_folder(folder_id)
        placement = await self.db.fetch_one(
            "SELECT 1 FROM library_plugin_placements WHERE folder_id = ? LIMIT 1",
            [folder_id],
        )
        if placement:
            raise LibraryConflictError(
                "Move or remove the folder's plugin placements before deleting it"
            )
        await self.db.execute(
            "DELETE FROM library_folders WHERE id = ?",
            [folder_id],
        )

    async def list_plugins(self, folder_id: str) -> list[dict]:
        await self.get_folder(folder_id)
        rows = await self.db.fetch_all(
            """SELECT folder_id, plugin_id, position, created_at
               FROM library_plugin_placements
               WHERE folder_id = ?
               ORDER BY position ASC, created_at ASC""",
            [folder_id],
        )
        eligible = set(self._eligible_plugin_ids())
        return [
            {**dict(row), "available": row["plugin_id"] in eligible}
            for row in rows
        ]

    async def add_placement(
        self,
        folder_id: str,
        plugin_id: str,
        position: int | None = None,
    ) -> dict:
        await self.get_folder(folder_id)
        self._validate_plugin_id(plugin_id)
        existing = await self.db.fetch_one(
            """SELECT 1 FROM library_plugin_placements
               WHERE folder_id = ? AND plugin_id = ?""",
            [folder_id, plugin_id],
        )
        if existing:
            raise LibraryConflictError("Plugin is already placed in this folder")
        if position is None:
            row = await self.db.fetch_one(
                "SELECT COALESCE(MAX(position) + 1, 0) AS position FROM library_plugin_placements WHERE folder_id = ?",
                [folder_id],
            )
            position = row["position"] if row else 0
        await self.db.execute(
            """INSERT INTO library_plugin_placements(folder_id, plugin_id, position)
               VALUES (?, ?, ?)""",
            [folder_id, plugin_id, position],
        )
        return await self.db.fetch_one(
            """SELECT folder_id, plugin_id, position, created_at
               FROM library_plugin_placements
               WHERE folder_id = ? AND plugin_id = ?""",
            [folder_id, plugin_id],
        )

    async def remove_placement(self, folder_id: str, plugin_id: str) -> None:
        await self.get_folder(folder_id)
        self._validate_folder_id(folder_id)
        self._validate_plugin_id_shape(plugin_id)
        placement = await self.db.fetch_one(
            """SELECT 1 FROM library_plugin_placements
               WHERE folder_id = ? AND plugin_id = ?""",
            [folder_id, plugin_id],
        )
        if not placement:
            raise LibraryNotFoundError("Plugin placement not found")
        await self.db.execute(
            "DELETE FROM library_plugin_placements WHERE folder_id = ? AND plugin_id = ?",
            [folder_id, plugin_id],
        )

    async def reorder_plugins(self, folder_id: str, plugin_ids: list[str]) -> list[dict]:
        await self.get_folder(folder_id)
        current = await self.list_plugins(folder_id)
        current_ids = {row["plugin_id"] for row in current}
        requested = set(plugin_ids)
        if requested != current_ids or len(plugin_ids) != len(current_ids):
            raise LibraryValidationError(
                "plugin_ids must contain every placed plugin exactly once"
            )
        for position, plugin_id in enumerate(plugin_ids):
            await self.db.execute(
                "UPDATE library_plugin_placements SET position = ? WHERE folder_id = ? AND plugin_id = ?",
                [position, folder_id, plugin_id],
            )
        return await self.list_plugins(folder_id)

    async def update_preference(
        self,
        plugin_id: str,
        is_favourite: bool,
    ) -> dict:
        self._validate_plugin_id(plugin_id)
        await self.db.execute(
            """INSERT INTO library_plugin_preferences(plugin_id, is_favourite, updated_at)
               VALUES (?, ?, CURRENT_TIMESTAMP)
               ON CONFLICT(plugin_id) DO UPDATE SET
                   is_favourite = excluded.is_favourite,
                   updated_at = CURRENT_TIMESTAMP""",
            [plugin_id, int(is_favourite)],
        )
        return await self.get_preference(plugin_id)

    async def mark_recent(self, plugin_id: str) -> dict:
        self._validate_plugin_id(plugin_id)
        await self.db.execute(
            """INSERT INTO library_plugin_preferences(plugin_id, recently_opened_at, updated_at)
               VALUES (?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
               ON CONFLICT(plugin_id) DO UPDATE SET
                   recently_opened_at = CURRENT_TIMESTAMP,
                   updated_at = CURRENT_TIMESTAMP""",
            [plugin_id],
        )
        return await self.get_preference(plugin_id)

    async def get_preference(self, plugin_id: str) -> dict:
        self._validate_plugin_id(plugin_id)
        row = await self.db.fetch_one(
            """SELECT plugin_id, is_favourite, recently_opened_at, updated_at
               FROM library_plugin_preferences WHERE plugin_id = ?""",
            [plugin_id],
        )
        if not row:
            return {
                "plugin_id": plugin_id,
                "is_favourite": False,
                "recently_opened_at": None,
                "updated_at": None,
            }
        data = dict(row)
        data["is_favourite"] = bool(data["is_favourite"])
        return data

    async def list_preferences(self) -> list[dict]:
        rows = await self.db.fetch_all(
            """SELECT plugin_id, is_favourite, recently_opened_at, updated_at
               FROM library_plugin_preferences
               ORDER BY recently_opened_at DESC"""
        )
        return [
            {**dict(row), "is_favourite": bool(row["is_favourite"])}
            for row in rows
        ]
