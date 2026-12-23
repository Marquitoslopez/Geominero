import mongoose from 'mongoose';
const schema=new mongoose.Schema({code:{type:String,required:true,unique:true},name:{type:String,required:true,trim:true},year:{type:Number,required:true,min:1,max:3},semester:{type:Number,required:true,min:1,max:2},description:{type:String,default:''},teachers:[{type:mongoose.Schema.Types.ObjectId,ref:'User'}],active:{type:Boolean,default:true}},{timestamps:true});
export default mongoose.model('Subject',schema);
