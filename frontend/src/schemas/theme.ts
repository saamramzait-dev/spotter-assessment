import { z } from 'zod'

export const themeSchema = z.enum(['light', 'dark'])

/** What is saved on the device. Null means "follow the device setting". */
export const savedThemeSchema = z.object({ choice: themeSchema.nullable() })
