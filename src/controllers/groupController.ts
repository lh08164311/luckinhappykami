import { Request, Response } from 'express';
import { dbGet, dbAll, dbRun } from '../utils/database';

// 分组标识规则：小写字母、数字、下划线，2-32位，不含 '-' 以便与 device_id 后缀切分
const GROUP_CODE_REGEX = /^[a-z0-9_]{2,32}$/;

// 获取分组列表（附带每个分组的卡密数量）
export const getGroups = async (req: Request, res: Response) => {
  try {
    const { status } = req.query;
    let whereClause = '1=1';
    const params: any[] = [];

    if (status !== undefined && status !== '') {
      whereClause += ' AND g.status = ?';
      params.push(parseInt(status as string));
    }

    const groups = await dbAll(
      `SELECT g.*, COUNT(c.id) as card_count
       FROM card_groups g
       LEFT JOIN cards c ON c.group_code = g.code
       WHERE ${whereClause}
       GROUP BY g.id
       ORDER BY g.id ASC`,
      params
    );

    res.json({
      code: 0,
      message: '获取分组列表成功',
      data: { groups },
    });
  } catch (error) {
    console.error('获取分组列表失败:', error);
    res.status(500).json({
      code: 500,
      message: '服务器内部错误',
    });
  }
};

// 新增分组
export const createGroup = async (req: Request, res: Response) => {
  try {
    const code = typeof req.body.code === 'string' ? req.body.code.trim() : '';
    const name = typeof req.body.name === 'string' ? req.body.name.trim() : '';
    const description = typeof req.body.description === 'string' ? req.body.description.trim() : '';

    if (!GROUP_CODE_REGEX.test(code)) {
      return res.status(400).json({
        code: 400,
        message: '分组标识须为2-32位小写字母、数字或下划线',
      });
    }

    const existing = await dbGet('SELECT id FROM card_groups WHERE code = ? COLLATE NOCASE', [code]);
    if (existing) {
      return res.status(400).json({
        code: 400,
        message: '分组标识已存在',
      });
    }

    const result = await dbRun(
      "INSERT INTO card_groups (code, name, description) VALUES (?, ?, ?)",
      [code, name || code, description || null]
    );

    const group = await dbGet('SELECT * FROM card_groups WHERE id = ?', [result.lastID]);

    res.json({
      code: 0,
      message: '分组创建成功',
      data: { group },
    });
  } catch (error) {
    console.error('创建分组失败:', error);
    res.status(500).json({
      code: 500,
      message: '服务器内部错误',
    });
  }
};

// 更新分组（仅允许修改名称和说明，标识不可修改）
export const updateGroup = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;

    if (req.body.code !== undefined) {
      return res.status(400).json({
        code: 400,
        message: '分组标识不可修改',
      });
    }

    const group = await dbGet('SELECT * FROM card_groups WHERE id = ?', [id]);
    if (!group) {
      return res.status(404).json({
        code: 404,
        message: '分组不存在',
      });
    }

    const name = typeof req.body.name === 'string' ? req.body.name.trim() : group.name;
    const description = typeof req.body.description === 'string' ? req.body.description.trim() : group.description;

    await dbRun(
      "UPDATE card_groups SET name = ?, description = ?, update_time = datetime('now','+8 hours') WHERE id = ?",
      [name || group.code, description || null, id]
    );

    const updated = await dbGet('SELECT * FROM card_groups WHERE id = ?', [id]);

    res.json({
      code: 0,
      message: '分组更新成功',
      data: { group: updated },
    });
  } catch (error) {
    console.error('更新分组失败:', error);
    res.status(500).json({
      code: 500,
      message: '服务器内部错误',
    });
  }
};

// 更新分组启停状态
export const updateGroupStatus = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { status } = req.body;

    if (status !== 0 && status !== 1) {
      return res.status(400).json({
        code: 400,
        message: '状态值必须为 0 或 1',
      });
    }

    const group = await dbGet('SELECT id FROM card_groups WHERE id = ?', [id]);
    if (!group) {
      return res.status(404).json({
        code: 404,
        message: '分组不存在',
      });
    }

    await dbRun(
      "UPDATE card_groups SET status = ?, update_time = datetime('now','+8 hours') WHERE id = ?",
      [status, id]
    );

    res.json({
      code: 0,
      message: status === 1 ? '分组启用成功' : '分组停用成功',
    });
  } catch (error) {
    console.error('更新分组状态失败:', error);
    res.status(500).json({
      code: 500,
      message: '服务器内部错误',
    });
  }
};

// 删除分组（存在关联卡密时拒绝删除，引导停用）
export const deleteGroup = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;

    const group = await dbGet('SELECT * FROM card_groups WHERE id = ?', [id]);
    if (!group) {
      return res.status(404).json({
        code: 404,
        message: '分组不存在',
      });
    }

    const cardCount = await dbGet('SELECT COUNT(*) as count FROM cards WHERE group_code = ?', [group.code]);
    if (cardCount.count > 0) {
      return res.status(400).json({
        code: 400,
        message: `该分组下存在 ${cardCount.count} 个卡密，不能删除，请改用停用`,
      });
    }

    await dbRun('DELETE FROM card_groups WHERE id = ?', [id]);

    res.json({
      code: 0,
      message: '分组删除成功',
    });
  } catch (error) {
    console.error('删除分组失败:', error);
    res.status(500).json({
      code: 500,
      message: '服务器内部错误',
    });
  }
};
