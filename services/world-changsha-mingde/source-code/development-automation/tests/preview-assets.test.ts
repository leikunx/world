import { testPreviewAssets } from "@libraries/development-automation/tests/preview-assets";
import { createApp } from "../../backend-service";

testPreviewAssets(createApp, "compressed-inline");
