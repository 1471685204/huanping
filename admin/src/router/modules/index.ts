import { AppRouteRecord } from '@/types/router'
import { qfRoutes } from './qf'
import { organizationTemplateRoutes } from './organization-template'
import { permissionTemplateRoutes } from './permission-template'
export const routeModules: AppRouteRecord[] = [
  ...qfRoutes,
  organizationTemplateRoutes,
  permissionTemplateRoutes,
]