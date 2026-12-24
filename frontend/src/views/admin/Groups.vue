<template>
  <div class="groups-admin">
    <el-card class="main-card" shadow="never">
      <template #header>
        <div class="card-header">
          <i-ep-folder-opened />
          <span>分组管理</span>
          <el-button type="primary" @click="openCreateDialog">
            <i-ep-plus />
            新增分组
          </el-button>
        </div>
      </template>

      <el-alert
        title="分组标识说明"
        description="分组标识用于区分不同软件：卡密生成时绑定分组，客户端设备ID须以 -分组标识 结尾（如 df_xxx-puhuo）才能通过验证。标识创建后不可修改；有卡密关联的分组只能停用，不能删除。"
        type="info"
        show-icon
        :closable="false"
        class="groups-alert"
      />

      <el-table :data="groups" v-loading="loading" stripe>
        <el-table-column prop="id" label="ID" width="80" />
        <el-table-column prop="code" label="分组标识" min-width="140">
          <template #default="scope">
            <el-tag type="primary">{{ scope.row.code }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="name" label="分组名称" min-width="140" />
        <el-table-column prop="description" label="说明" min-width="180">
          <template #default="scope">
            {{ scope.row.description || '-' }}
          </template>
        </el-table-column>
        <el-table-column prop="card_count" label="卡密数" width="100" />
        <el-table-column prop="status" label="状态" width="100">
          <template #default="scope">
            <el-tag :type="scope.row.status === 1 ? 'success' : 'danger'">
              {{ scope.row.status === 1 ? '启用' : '停用' }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="create_time" label="创建时间" min-width="160">
          <template #default="scope">
            {{ formatDate(scope.row.create_time) }}
          </template>
        </el-table-column>
        <el-table-column label="操作" width="220" fixed="right">
          <template #default="scope">
            <div class="operation-buttons">
              <el-button size="small" type="primary" @click="openEditDialog(scope.row)">
                编辑
              </el-button>
              <el-button
                size="small"
                :type="scope.row.status === 1 ? 'warning' : 'success'"
                @click="toggleStatus(scope.row)"
              >
                {{ scope.row.status === 1 ? '停用' : '启用' }}
              </el-button>
              <el-tooltip
                v-if="scope.row.card_count > 0"
                content="该分组下存在卡密，不能删除，请改用停用"
                placement="top"
              >
                <span>
                  <el-button size="small" type="danger" disabled>删除</el-button>
                </span>
              </el-tooltip>
              <el-button
                v-else
                size="small"
                type="danger"
                @click="deleteGroup(scope.row)"
              >
                删除
              </el-button>
            </div>
          </template>
        </el-table-column>
      </el-table>
    </el-card>

    <!-- 新增/编辑分组对话框 -->
    <el-dialog
      v-model="showDialog"
      :title="editingGroup ? '编辑分组' : '新增分组'"
      width="500px"
    >
      <el-form
        ref="formRef"
        :model="form"
        :rules="rules"
        label-width="100px"
      >
        <el-form-item label="分组标识" prop="code">
          <el-input
            v-model="form.code"
            :disabled="!!editingGroup"
            placeholder="如 puhuo（2-32位小写字母、数字、下划线）"
            clearable
          />
          <div v-if="!editingGroup" class="form-tip">
            客户端设备ID须以 -{{ form.code || '分组标识' }} 结尾，创建后不可修改
          </div>
        </el-form-item>
        <el-form-item label="分组名称" prop="name">
          <el-input v-model="form.name" placeholder="如 扑火" clearable />
        </el-form-item>
        <el-form-item label="说明">
          <el-input
            v-model="form.description"
            type="textarea"
            :rows="2"
            placeholder="分组用途说明（可选）"
          />
        </el-form-item>
      </el-form>

      <template #footer>
        <el-button @click="showDialog = false">取消</el-button>
        <el-button type="primary" @click="submit" :loading="saving">
          {{ editingGroup ? '保存' : '创建' }}
        </el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, onMounted } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { groupAPI } from '@/services/api'
import type { FormInstance } from 'element-plus'

interface Group {
  id: number
  code: string
  name: string
  description?: string
  status: number
  card_count: number
  create_time: string
}

const loading = ref(false)
const saving = ref(false)
const showDialog = ref(false)
const groups = ref<Group[]>([])
const editingGroup = ref<Group | null>(null)
const formRef = ref<FormInstance>()

const form = reactive({
  code: '',
  name: '',
  description: ''
})

const rules = {
  code: [
    { required: true, message: '请输入分组标识', trigger: 'blur' },
    { pattern: /^[a-z0-9_]{2,32}$/, message: '须为2-32位小写字母、数字或下划线', trigger: 'blur' }
  ],
  name: [
    { required: true, message: '请输入分组名称', trigger: 'blur' }
  ]
}

const loadGroups = async () => {
  loading.value = true
  try {
    const response = await groupAPI.getGroups()
    if (response.data.code === 0) {
      groups.value = response.data.data.groups
    } else {
      ElMessage.error(response.data.message || '加载分组失败')
    }
  } catch (error: any) {
    ElMessage.error(error.response?.data?.message || '加载分组失败')
  } finally {
    loading.value = false
  }
}

const resetForm = () => {
  form.code = ''
  form.name = ''
  form.description = ''
  formRef.value?.clearValidate()
}

const openCreateDialog = () => {
  editingGroup.value = null
  resetForm()
  showDialog.value = true
}

const openEditDialog = (group: Group) => {
  editingGroup.value = group
  form.code = group.code
  form.name = group.name || ''
  form.description = group.description || ''
  formRef.value?.clearValidate()
  showDialog.value = true
}

const submit = async () => {
  if (!formRef.value) return
  try {
    await formRef.value.validate()
    saving.value = true
    if (editingGroup.value) {
      await groupAPI.updateGroup(editingGroup.value.id, {
        name: form.name.trim(),
        description: form.description.trim()
      })
      ElMessage.success('分组更新成功')
    } else {
      await groupAPI.createGroup({
        code: form.code.trim(),
        name: form.name.trim(),
        description: form.description.trim()
      })
      ElMessage.success('分组创建成功')
    }
    showDialog.value = false
    loadGroups()
  } catch (error: any) {
    ElMessage.error(error.response?.data?.message || '保存分组失败')
  } finally {
    saving.value = false
  }
}

const toggleStatus = async (group: Group) => {
  const nextStatus = group.status === 1 ? 0 : 1
  try {
    await ElMessageBox.confirm(
      nextStatus === 0
        ? `停用后「${group.code}」分组下所有卡密将无法验证，确定停用吗？`
        : `确定启用「${group.code}」分组吗？`,
      nextStatus === 0 ? '确认停用' : '确认启用',
      {
        confirmButtonText: '确定',
        cancelButtonText: '取消',
        type: nextStatus === 0 ? 'warning' : 'success'
      }
    )
    await groupAPI.updateGroupStatus(group.id, nextStatus as 0 | 1)
    ElMessage.success(nextStatus === 0 ? '分组停用成功' : '分组启用成功')
    loadGroups()
  } catch (error: any) {
    if (error !== 'cancel') {
      ElMessage.error(error.response?.data?.message || '操作失败')
    }
  }
}

const deleteGroup = async (group: Group) => {
  try {
    await ElMessageBox.confirm(
      `确定要删除分组 "${group.code}" 吗？此操作不可恢复！`,
      '确认删除',
      {
        confirmButtonText: '确定',
        cancelButtonText: '取消',
        type: 'warning'
      }
    )
    await groupAPI.deleteGroup(group.id)
    ElMessage.success('分组删除成功')
    loadGroups()
  } catch (error: any) {
    if (error !== 'cancel') {
      ElMessage.error(error.response?.data?.message || '删除失败')
    }
  }
}

const formatDate = (dateString: string) => {
  if (!dateString) return '-'
  const hasTz = /Z$|[+-]\d{2}:?\d{2}$/.test(dateString)
  const normalized = dateString.replace(' ', 'T') + (hasTz ? '' : '+08:00')
  return new Date(normalized).toLocaleString('zh-CN')
}

onMounted(() => {
  loadGroups()
})
</script>

<style scoped>
.groups-admin {
  padding: 20px;
}

.main-card {
  border: none;
  background: rgba(255, 255, 255, 0.9);
  backdrop-filter: blur(10px);
}

.card-header {
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: 18px;
  font-weight: 600;
}

.card-header .el-button {
  margin-left: auto;
}

.groups-alert {
  margin-bottom: 20px;
}

.form-tip {
  font-size: 12px;
  color: #909399;
  line-height: 1.4;
  margin-top: 4px;
}

.operation-buttons {
  display: flex;
  gap: 5px;
  flex-wrap: wrap;
}
</style>
