from fastapi import APIRouter, HTTPException

from app.services.library.library_service import (
    LibraryConflictError,
    LibraryNotFoundError,
    LibraryValidationError,
)
from app.services.library.schemas import (
    AddPlacement,
    CreateFolder,
    ReorderFolders,
    ReorderPlacements,
    UpdateFolder,
    UpdatePreference,
)


class LibraryRouter:
    def __init__(self, service):
        self.service = service
        self.router = APIRouter()
        self.router.add_api_route("/library/folders", self.list_folders, methods=["GET"])
        self.router.add_api_route("/library/folders", self.create_folder, methods=["POST"])
        self.router.add_api_route("/library/folders/reorder", self.reorder_folders, methods=["PUT"])
        self.router.add_api_route("/library/folders/{folder_id}", self.get_folder, methods=["GET"])
        self.router.add_api_route("/library/folders/{folder_id}", self.update_folder, methods=["PATCH"])
        self.router.add_api_route("/library/folders/{folder_id}", self.delete_folder, methods=["DELETE"])
        self.router.add_api_route("/library/folders/{folder_id}/plugins", self.list_plugins, methods=["GET"])
        self.router.add_api_route("/library/plugin-placements", self.add_placement, methods=["POST"])
        self.router.add_api_route(
            "/library/plugin-placements/reorder",
            self.reorder_placements,
            methods=["PUT"],
        )
        self.router.add_api_route(
            "/library/plugin-placements/{folder_id}/{plugin_id}",
            self.remove_placement,
            methods=["DELETE"],
        )
        self.router.add_api_route(
            "/library/plugins/{plugin_id}/preference",
            self.update_preference,
            methods=["PUT"],
        )
        self.router.add_api_route(
            "/library/plugins/{plugin_id}/recent",
            self.mark_recent,
            methods=["PUT"],
        )
        self.router.add_api_route(
            "/library/preferences",
            self.list_preferences,
            methods=["GET"],
        )

    def _raise(self, error: Exception) -> None:
        if isinstance(error, LibraryNotFoundError):
            raise HTTPException(status_code=404, detail=str(error))
        if isinstance(error, LibraryConflictError):
            raise HTTPException(status_code=409, detail=str(error))
        raise HTTPException(status_code=422, detail=str(error))

    async def list_folders(self):
        return {"folders": await self.service.list_folders()}

    async def get_folder(self, folder_id: str):
        try:
            return await self.service.get_folder(folder_id)
        except (LibraryNotFoundError, LibraryValidationError) as error:
            self._raise(error)

    async def create_folder(self, body: CreateFolder):
        try:
            return await self.service.create_folder(body.id, body.name, body.icon)
        except (LibraryConflictError, LibraryValidationError) as error:
            self._raise(error)

    async def update_folder(self, folder_id: str, body: UpdateFolder):
        try:
            return await self.service.update_folder(folder_id, body.name, body.icon)
        except (LibraryNotFoundError, LibraryValidationError) as error:
            self._raise(error)

    async def reorder_folders(self, body: ReorderFolders):
        try:
            return {"folders": await self.service.reorder_folders(body.folder_ids)}
        except (LibraryValidationError, LibraryNotFoundError) as error:
            self._raise(error)

    async def delete_folder(self, folder_id: str):
        try:
            await self.service.delete_folder(folder_id)
            return {"ok": True}
        except (LibraryNotFoundError, LibraryConflictError, LibraryValidationError) as error:
            self._raise(error)

    async def list_plugins(self, folder_id: str):
        try:
            return {"plugins": await self.service.list_plugins(folder_id)}
        except (LibraryNotFoundError, LibraryValidationError) as error:
            self._raise(error)

    async def add_placement(self, body: AddPlacement):
        try:
            return await self.service.add_placement(
                body.folder_id,
                body.plugin_id,
                body.position,
            )
        except (
            LibraryNotFoundError,
            LibraryConflictError,
            LibraryValidationError,
        ) as error:
            self._raise(error)

    async def reorder_placements(self, body: ReorderPlacements):
        try:
            return {
                "plugins": await self.service.reorder_plugins(
                    body.folder_id,
                    body.plugin_ids,
                )
            }
        except (
            LibraryNotFoundError,
            LibraryConflictError,
            LibraryValidationError,
        ) as error:
            self._raise(error)

    async def remove_placement(self, folder_id: str, plugin_id: str):
        try:
            await self.service.remove_placement(folder_id, plugin_id)
            return {"ok": True}
        except (
            LibraryNotFoundError,
            LibraryConflictError,
            LibraryValidationError,
        ) as error:
            self._raise(error)

    async def update_preference(self, plugin_id: str, body: UpdatePreference):
        try:
            return await self.service.update_preference(plugin_id, body.is_favourite)
        except LibraryValidationError as error:
            self._raise(error)

    async def mark_recent(self, plugin_id: str):
        try:
            return await self.service.mark_recent(plugin_id)
        except LibraryValidationError as error:
            self._raise(error)

    async def list_preferences(self):
        return {"preferences": await self.service.list_preferences()}
