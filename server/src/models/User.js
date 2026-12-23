import mongoose from 'mongoose';
const userSchema=new mongoose.Schema({
 name:{type:String,required:true,trim:true},email:{type:String,required:true,unique:true,lowercase:true,trim:true},
 password:{type:String,required:true,select:false},role:{type:String,enum:['admin','teacher','student'],default:'student'},
 legajo:{type:String,trim:true},active:{type:Boolean,default:true},subjects:[{type:mongoose.Schema.Types.ObjectId,ref:'Subject'}]
},{timestamps:true});
export default mongoose.model('User',userSchema);
