import { pool } from '../../database/pool.js'

export interface EffectiveTemplate {
  siteTemplateVersionId: string
  siteId: string
  templateName: string
  versionNo: number
  effectiveFrom: string
  effectiveTo: string | null
  sections: unknown[]
  requiredFiles: unknown[]
}

export async function findEffectiveTemplate(siteId: string, reportDate: string): Promise<EffectiveTemplate | null> {
  const header = await pool.query<{
    site_template_version_id: string
    site_id: string
    name: string
    version_no: number
    effective_from: string
    effective_to: string | null
  }>(
    `select stv.site_template_version_id, st.site_id, st.name, stv.version_no,
            stv.effective_from::text, stv.effective_to::text
     from site_template_version stv
     join site_template st on st.site_template_id = stv.site_template_id
     where st.site_id = $1 and stv.status = 'PUBLISHED'
       and stv.effective_from <= $2::date
       and (stv.effective_to is null or stv.effective_to >= $2::date)
     order by stv.version_no desc limit 1`,
    [siteId, reportDate],
  )
  const version = header.rows[0]
  if (!version) return null

  const [sections, requiredFiles] = await Promise.all([
    pool.query(
      `select sts.site_template_section_id as "siteTemplateSectionId",
              s.code, coalesce(sts.title_override, s.name) as title,
              sts.display_order as "displayOrder", sts.layout_json as layout
       from site_template_section sts join section s on s.section_id = sts.section_id
       where sts.site_template_version_id = $1 order by sts.display_order`,
      [version.site_template_version_id],
    ),
    pool.query(
      `select source_file_requirement_id as "sourceFileRequirementId", code,
              display_name as "displayName", required, file_type as "fileType",
              min_count as "minCount", max_count as "maxCount", filename_pattern as "filenamePattern"
       from source_file_requirement where site_template_version_id = $1 order by display_name`,
      [version.site_template_version_id],
    ),
  ])

  return {
    siteTemplateVersionId: version.site_template_version_id,
    siteId: version.site_id,
    templateName: version.name,
    versionNo: version.version_no,
    effectiveFrom: version.effective_from,
    effectiveTo: version.effective_to,
    sections: sections.rows,
    requiredFiles: requiredFiles.rows,
  }
}
