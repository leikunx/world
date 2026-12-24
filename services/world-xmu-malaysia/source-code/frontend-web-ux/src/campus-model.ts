import { parkingDetail } from "./street";
import { streetLights } from "./lamps";
import { westernCampus } from "./west";
import { sports } from "./sports";
import { residences } from "./residences";
import { mainHall, teachingHalls } from "./academic";
import { entrance } from "./entry";
import { waterfront } from "./waterfront";
import { Model, type SurveyObserver } from "./kit";

// The painted atlas is keyed by the assembled model's ordered geometry.
// Keep the renderer and the offline compatibility check on this one path.
export function campusModel(observe?: SurveyObserver) {
  const model = new Model(observe);
  model.site("A3");
  mainHall(model);
  teachingHalls(model);
  model.site("gate");
  entrance(model);
  residences(model);
  waterfront(model);
  sports(model);
  westernCampus(model);
  model.site();
  parkingDetail(model);
  streetLights(model);
  return model;
}
