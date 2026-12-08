import express from 'express';
import authHandler from "../middleware/authHandler.js";
import * as productController from "../controllers/admin/productsController.js";
import { receiveProductImage, uploadProductImage } from "../controllers/admin/productImagesController.js";
import * as orderController from "../controllers/store/orderController.js";
import * as contactController from "../controllers/contactController.js";

const adminRouter = express.Router();

// All admin endpoints require the HttpOnly session cookie issued by /auth/v1/login.
adminRouter.use(authHandler);
adminRouter.get("/products", productController.list);
adminRouter.post("/products/images", receiveProductImage, uploadProductImage);
adminRouter.patch("/products/bulk", productController.bulkUpdate);
adminRouter.post("/products/bulk-delete", productController.bulkRemove);
adminRouter.delete("/products/bulk", productController.bulkRemove);
adminRouter.get("/products/type-options", productController.listTypeOptions);
adminRouter.get("/products/:id", productController.getOne);
adminRouter.post("/products", productController.create);
adminRouter.patch("/products/:id", productController.update);
adminRouter.put("/products/:id", productController.update);
adminRouter.delete("/products/:id", productController.remove);
adminRouter.get("/orders", orderController.listAdmin);
adminRouter.get("/orders/:id", orderController.getAdmin);
adminRouter.delete("/orders/:id", orderController.deleteAdmin);
adminRouter.patch("/orders/:id/status", orderController.updateAdminStatus);
adminRouter.get("/messages", contactController.listAdmin);

export default adminRouter;
