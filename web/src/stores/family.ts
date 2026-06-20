import { defineStore } from 'pinia'
import { ref } from 'vue'
import type { FamilyGroup, FamilyMember } from '@/api/types'
import * as familyApi from '@/api/family'

export const useFamilyStore = defineStore('family', () => {
  const currentFamily = ref<FamilyGroup | null>(null)
  const families = ref<FamilyGroup[]>([])
  const members = ref<FamilyMember[]>([])

  async function fetchCurrentFamily() {
    const res = await familyApi.getCurrentFamily()
    if (res.code === 200 && res.data) {
      currentFamily.value = res.data
    }
    return res
  }

  async function fetchFamilies() {
    const res = await familyApi.getFamilies()
    if (res.code === 200 && res.data) {
      families.value = res.data
    }
    return res
  }

  async function switchFamily(familyId: number) {
    const res = await familyApi.switchFamily(familyId)
    if (res.code === 200) {
      await fetchCurrentFamily()
      await fetchFamilies()
    }
    return res
  }

  async function fetchMembers() {
    const res = await familyApi.getFamilyMembers()
    if (res.code === 200 && res.data) {
      members.value = res.data
    }
    return res
  }

  return { currentFamily, families, members, fetchCurrentFamily, fetchFamilies, switchFamily, fetchMembers }
})