import express from 'express';
import sql from 'mssql';
import  dbConfig  from '../dbConfig'; // optional, or keep config inline

const router = express.Router();

// Create site
router.post('/', async (req, res) => {
  try {
    const { code, name, qrCode, barCode, active, companies } = req.body;
    const conn = await sql.connect(dbConfig);

    const result = await conn.request()
      .input('code', sql.VarChar, code)
      .input('name', sql.VarChar, name)
      .input('qr', sql.VarChar, qrCode)
      .input('bar', sql.VarChar, barCode)
      .input('active', sql.Char, active ? 'Y' : 'N')
      .query(`
        INSERT INTO TblHPCusJobSite 
          (HPCusJobSite_Code, HPCusJobSite_Name, HPCusJobSite_QRCode, HPCusJobSite_BarCode, HPCusJobSite_ActDe_Yn)
        OUTPUT INSERTED.HPCusJobSite_Id
        VALUES (@code, @name, @qr, @bar, @active)
      `);

    const siteId = result.recordset[0].HPCusJobSite_Id;

    // Insert companies if provided
    if (companies && companies.length > 0) {
      for (const comp of companies) {
        await conn.request()
          .input('siteId', sql.Int, siteId)
          .input('compCode', sql.VarChar, comp.code)
          .input('compName', sql.VarChar, comp.name)
          .query(`
            INSERT INTO TblDpApplComCo 
              (HPCusJobSite_Id, HPCusJobSiteCo_Code, HPCusJobSiteCo_Name)
            VALUES (@siteId, @compCode, @compName)
          `);
      }
    }

    res.status(201).json({ message: 'Site created successfully', siteId });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Get all sites
router.get('/', async (req, res) => {
  try {
    const conn = await sql.connect(dbConfig);
    const sites = await conn.request().query(`SELECT * FROM TblHPCusJobSite`);

    for (const site of sites.recordset) {
      const comps = await conn.request()
        .input('siteId', sql.Int, site.HPCusJobSite_Id)
        .query(`SELECT * FROM TblDpApplComCo WHERE HPCusJobSite_Id = @siteId`);
      site.companies = comps.recordset;
    }

    res.json(sites.recordset);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

export default router;
