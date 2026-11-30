const Department = require('../models/Department');
const Teacher = require('../models/Teacher');
const AuditLog = require('../models/AuditLog');

exports.getAllDepartments = async (req, res) => {
  try {
    const { page = 1, limit = 50, search, isActive } = req.query;
    
    const query = {};
    if (isActive !== undefined) query.isActive = isActive === 'true';
    if (search) {
      query.$or = [
        { name: { $regex: search, $options: 'i' } },
        { code: { $regex: search, $options: 'i' } }
      ];
    }
    
    const departments = await Department.find(query)
      .populate('headTeacher', 'fullName teacherId')
      .sort({ name: 1 })
      .skip((page - 1) * limit)
      .limit(parseInt(limit));
    
    const total = await Department.countDocuments(query);
    
    const departmentsWithCount = await Promise.all(
      departments.map(async (dept) => {
        const teacherCount = await Teacher.countDocuments({ 
          department: dept._id, 
          status: 'APPROVED' 
        });
        return {
          ...dept.toObject(),
          teacherCount
        };
      })
    );
    
    res.json({
      success: true,
      data: {
        departments: departmentsWithCount,
        pagination: {
          currentPage: parseInt(page),
          totalPages: Math.ceil(total / limit),
          totalItems: total,
          itemsPerPage: parseInt(limit)
        }
      }
    });
  } catch (error) {
    console.error('Get all departments error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch departments'
    });
  }
};

exports.getDepartmentById = async (req, res) => {
  try {
    const department = await Department.findById(req.params.id)
      .populate('headTeacher', 'fullName teacherId');
    
    if (!department) {
      return res.status(404).json({
        success: false,
        message: 'Department not found'
      });
    }
    
    const teacherCount = await Teacher.countDocuments({ 
      department: department._id, 
      status: 'APPROVED' 
    });
    
    res.json({
      success: true,
      data: { 
        department: {
          ...department.toObject(),
          teacherCount
        }
      }
    });
  } catch (error) {
    console.error('Get department by ID error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch department'
    });
  }
};

exports.createDepartment = async (req, res) => {
  try {
    const { name, code, description, headTeacher } = req.body;
    
    const department = await Department.create({
      name,
      code: code.toUpperCase(),
      description,
      headTeacher: headTeacher || null
    });
    
    await AuditLog.create({
      user: req.user._id,
      action: 'DEPARTMENT_CREATED',
      resource: 'Department',
      resourceId: department._id,
      details: { name, code },
      ipAddress: req.ip,
      userAgent: req.get('User-Agent')
    });
    
    const newDepartment = await Department.findById(department._id)
      .populate('headTeacher', 'fullName teacherId');
    
    res.status(201).json({
      success: true,
      message: 'Department created successfully',
      data: { department: newDepartment }
    });
  } catch (error) {
    console.error('Create department error:', error);
    if (error.code === 11000) {
      return res.status(400).json({
        success: false,
        message: 'Department name or code already exists'
      });
    }
    res.status(500).json({
      success: false,
      message: 'Failed to create department'
    });
  }
};

exports.updateDepartment = async (req, res) => {
  try {
    const { name, code, description, headTeacher, isActive } = req.body;
    
    const department = await Department.findById(req.params.id);
    
    if (!department) {
      return res.status(404).json({
        success: false,
        message: 'Department not found'
      });
    }
    
    if (name) department.name = name;
    if (code) department.code = code.toUpperCase();
    if (description !== undefined) department.description = description;
    if (headTeacher !== undefined) department.headTeacher = headTeacher || null;
    if (isActive !== undefined) department.isActive = isActive;
    
    await department.save();
    
    await AuditLog.create({
      user: req.user._id,
      action: 'DEPARTMENT_UPDATED',
      resource: 'Department',
      resourceId: department._id,
      ipAddress: req.ip,
      userAgent: req.get('User-Agent')
    });
    
    const updatedDepartment = await Department.findById(department._id)
      .populate('headTeacher', 'fullName teacherId');
    
    res.json({
      success: true,
      message: 'Department updated successfully',
      data: { department: updatedDepartment }
    });
  } catch (error) {
    console.error('Update department error:', error);
    if (error.code === 11000) {
      return res.status(400).json({
        success: false,
        message: 'Department name or code already exists'
      });
    }
    res.status(500).json({
      success: false,
      message: 'Failed to update department'
    });
  }
};

exports.deleteDepartment = async (req, res) => {
  try {
    const department = await Department.findById(req.params.id);
    
    if (!department) {
      return res.status(404).json({
        success: false,
        message: 'Department not found'
      });
    }
    
    const teacherCount = await Teacher.countDocuments({ department: department._id });
    if (teacherCount > 0) {
      return res.status(400).json({
        success: false,
        message: 'Cannot delete department with assigned teachers'
      });
    }
    
    await Department.findByIdAndDelete(department._id);
    
    await AuditLog.create({
      user: req.user._id,
      action: 'DEPARTMENT_DELETED',
      resource: 'Department',
      resourceId: department._id,
      ipAddress: req.ip,
      userAgent: req.get('User-Agent')
    });
    
    res.json({
      success: true,
      message: 'Department deleted successfully'
    });
  } catch (error) {
    console.error('Delete department error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to delete department'
    });
  }
};