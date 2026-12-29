from pydantic import BaseModel, Field


FOLDER_ID_PATTERN = r"^[a-z][a-z0-9]*(?:[-_][a-z0-9]+)*$"
PLUGIN_ID_PATTERN = r"^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$"


class CreateFolder(BaseModel):
    id: str = Field(pattern=FOLDER_ID_PATTERN)
    name: str = Field(min_length=1, max_length=80)
    icon: str = Field(default="folder", max_length=64)


class UpdateFolder(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=80)
    icon: str | None = Field(default=None, max_length=64)


class ReorderFolders(BaseModel):
    folder_ids: list[str] = Field(min_length=1)


class AddPlacement(BaseModel):
    folder_id: str
    plugin_id: str
    position: int | None = Field(default=None, ge=0)


class ReorderPlacements(BaseModel):
    folder_id: str
    plugin_ids: list[str] = Field(min_length=1)


class UpdatePreference(BaseModel):
    is_favourite: bool
