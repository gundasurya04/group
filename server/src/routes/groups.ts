import { Router } from "express";
import { z } from "zod";
import { pool } from "../db/pool.js";
import { optionalAuth, requireAuth } from "../middleware/auth.js";
import { listGroupMessages, postGroupMessage } from "../services/chatService.js";
import {
  autoMatchOrJoinGroup,
  createGroup,
  hydrateGroupOrder,
  joinGroup,
  leaveGroup,
  listGroups,
  listMyGroups,
  previewGroupMatch,
} from "../services/groupService.js";

export const groupsRouter = Router();

groupsRouter.get("/groups", optionalAuth, async (req, res, next) => {
  try {
    const list = await listGroups(
      {
        communityId: req.query.communityId ? Number(req.query.communityId) : undefined,
        storeId: req.query.storeId ? Number(req.query.storeId) : undefined,
        deliveryMethod: req.query.deliveryMethod ? String(req.query.deliveryMethod) : undefined,
        activeOnly: req.query.activeOnly === "true",
      },
      req.user?.id ?? null,
      req.user?.role === "ADMIN"
    );
    res.json(list);
  } catch (err) {
    next(err);
  }
});

groupsRouter.get("/groups/my", requireAuth, async (req, res, next) => {
  try {
    const list = await listMyGroups(req.user!.id, req.user!.role === "ADMIN");
    res.json(list);
  } catch (err) {
    next(err);
  }
});

groupsRouter.get("/groups/:id", optionalAuth, async (req, res, next) => {
  try {
    const dto = await hydrateGroupOrder(
      pool,
      Number(req.params.id),
      req.user?.id ?? null,
      req.user?.role === "ADMIN"
    );
    res.json(dto);
  } catch (err) {
    next(err);
  }
});

groupsRouter.post("/groups", requireAuth, async (req, res, next) => {
  try {
    const schema = z.object({
      title: z.string().trim().max(160).optional(),
      storeId: z.number().int().positive(),
      communityId: z.number().int().positive().optional(),
      deliveryMethod: z.enum(["COMMON_PICKUP", "DOORSTEP"]),
      allocationMethod: z.enum(["EQUAL", "PROPORTIONAL", "ADMIN_CONFIGURED"]).optional(),
      pickupPointId: z.number().int().positive().optional(),
      addressId: z.number().int().positive().optional(),
      maxMembers: z.number().int().min(2).max(20).optional(),
      closingInHours: z.number().int().min(1).max(24).optional(),
    });
    const body = schema.parse(req.body);
    const created = await createGroup(req.user!, body);
    res.status(201).json(created);
  } catch (err) {
    next(err);
  }
});

groupsRouter.post("/groups/:id/join", requireAuth, async (req, res, next) => {
  try {
    const schema = z.object({
      addressId: z.number().int().positive().optional(),
    });
    const body = schema.parse(req.body || {});
    const updated = await joinGroup(req.user!, Number(req.params.id), body.addressId);
    res.json(updated);
  } catch (err) {
    next(err);
  }
});

groupsRouter.post("/groups/:id/leave", requireAuth, async (req, res, next) => {
  try {
    const updated = await leaveGroup(req.user!, Number(req.params.id));
    res.json(updated);
  } catch (err) {
    next(err);
  }
});

groupsRouter.post("/groups/match/preview", requireAuth, async (req, res, next) => {
  try {
    const schema = z.object({
      storeId: z.number().int().positive(),
      communityId: z.number().int().positive().optional(),
      deliveryMethod: z.enum(["COMMON_PICKUP", "DOORSTEP"]),
      pickupPointId: z.number().int().positive().optional(),
      addressId: z.number().int().positive().optional(),
    });
    const body = schema.parse(req.body);
    const result = await previewGroupMatch(req.user!, body);
    res.json(result);
  } catch (err) {
    next(err);
  }
});

groupsRouter.post("/groups/match", requireAuth, async (req, res, next) => {
  try {
    const schema = z.object({
      storeId: z.number().int().positive(),
      communityId: z.number().int().positive().optional(),
      deliveryMethod: z.enum(["COMMON_PICKUP", "DOORSTEP"]),
      pickupPointId: z.number().int().positive().optional(),
      addressId: z.number().int().positive().optional(),
      createIfNoMatch: z.boolean().optional(),
    });
    const body = schema.parse(req.body);
    const result = await autoMatchOrJoinGroup(req.user!, body);
    res.json(result);
  } catch (err) {
    next(err);
  }
});

groupsRouter.get("/groups/:id/messages", requireAuth, async (req, res, next) => {
  try {
    const messages = await listGroupMessages(Number(req.params.id));
    res.json(messages);
  } catch (err) {
    next(err);
  }
});

groupsRouter.post("/groups/:id/messages", requireAuth, async (req, res, next) => {
  try {
    const schema = z.object({
      content: z.string().trim().min(1).max(1000),
      messageType: z.enum(["TEXT", "PRODUCT_SHARE", "ANNOUNCEMENT"]).optional(),
      productId: z.number().int().positive().optional().nullable(),
    });
    const body = schema.parse(req.body);
    const created = await postGroupMessage({
      groupOrderId: Number(req.params.id),
      senderId: req.user!.id,
      senderDisplayName: req.user!.fullName,
      senderRole: req.user!.role,
      messageType: body.messageType,
      content: body.content,
      productId: body.productId ?? null,
    });
    res.status(201).json(created);
  } catch (err) {
    next(err);
  }
});
